import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { SyntaxKind, type CallExpression, type Node, type SourceFile } from "ts-morph";
import { finding, findingAtFile, hasOrderedWrite, hasTimeoutOrSignal, isFetchCall, isCallInsideLoop } from "../helpers.js";
import type { Finding, RuleContext, RuleDefinition } from "../types.js";

type Detector = (ctx: RuleContext, rule: RuleDefinition) => ReturnType<typeof finding>[];

function define(
  family: string,
  tier: RuleDefinition["tier"],
  confidence: RuleDefinition["confidence"],
  whyItHurts: string,
  appliesWhen: RuleDefinition["appliesWhen"],
  detector: Detector,
): RuleDefinition {
  const rule: RuleDefinition = {
    family, tier, minEvidence: "static", confidence, appliesWhen, whyItHurts,
    fixRecipe: `references/rules/${family}.md`,
    detect: (ctx) => detector(ctx, rule),
  };
  return rule;
}

function calls(file: SourceFile): CallExpression[] { return file.getDescendantsOfKind(SyntaxKind.CallExpression); }
function name(call: CallExpression): string { return call.getExpression().getText().split(".").pop() ?? ""; }
function sourceText(file: SourceFile): string { return file.getFullText(); }
function hasSignal(text: string): boolean { return /AbortController|AbortSignal|\bsignal\s*:|request\.signal|\.signal\b/i.test(text); }
function hasGuard(text: string): boolean { return /AbortController|ignore\s*=|cancelled\s*=|isCurrent|requestId|sequenceRef|generation/i.test(text); }
function hasDebounce(text: string): boolean { return /debounc|setTimeout|useDeferredValue|useTransition/i.test(text); }
function inClient(file: SourceFile): boolean { return /^\s*["']use client["']\s*;?/m.test(sourceText(file)); }
function isApiRoute(ctx: RuleContext, file: SourceFile): boolean { return ctx.routes.some((route) => route.file === relative(ctx.root, file.getFilePath()).split(sep).join("/") && route.kind === "api"); }
function isEffectCall(call: CallExpression): boolean { return /^(useEffect|useLayoutEffect)$/.test(name(call)); }
function handlerMethod(node: Node): boolean { return node.getKind() === SyntaxKind.MethodDeclaration || node.getKind() === SyntaxKind.FunctionDeclaration || node.getKind() === SyntaxKind.ArrowFunction || node.getKind() === SyntaxKind.FunctionExpression; }

export const requestNoAbortRule = define("request-no-abort", 1, "high", "Requests that outlive their component waste work and can update an unmounted view.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const effect of calls(file).filter(isEffectCall)) {
    const text = effect.getText();
    if (/\bfetch\s*\(/.test(text) && !hasSignal(text) && !/return\s*\(\s*\)/.test(text)) out.push(finding(ctx, rule, effect, "Effect starts a request without cancellation or cleanup."));
  }
  return out;
});

export const searchNoDebounceRule = define("search-no-debounce", 2, "medium", "Sending a request for every keystroke creates avoidable upstream traffic and queue pressure.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const attr of file.getDescendantsOfKind(SyntaxKind.JsxAttribute)) {
    if (!/^onChange$/i.test(attr.getNameNode().getText())) continue;
    const expression = attr.getInitializer()?.asKind(SyntaxKind.JsxExpression)?.getExpression();
    const identifier = expression?.getText();
    const declaration = identifier ? file.getVariableDeclaration(identifier) : undefined;
    const variableText = identifier ? sourceText(file).match(new RegExp(`\\b(?:const|let|var)\\s+${identifier}\\s*=([^;]+)`))?.[1] : undefined;
    const text = declaration?.getInitializer()?.getText() ?? variableText ?? attr.getText();
    if (/fetch\s*\(/.test(text) && !hasDebounce(text)) out.push(finding(ctx, rule, attr, "Input change handler sends a request without a debounce or deferred value."));
  }
  return out;
});

export const staleResponseRaceRule = define("stale-response-race", 2, "medium", "An older response can arrive last and replace state from a newer request.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const effect of calls(file).filter(isEffectCall)) {
    const text = effect.getText();
    if (/\bfetch\s*\(/.test(text) && /\bset[A-Z]\w*\b/.test(text) && !hasGuard(text)) out.push(finding(ctx, rule, effect, "Fetch response updates state without a stale-response guard."));
  }
  return out;
});

export const duplicateFetchRule = define("duplicate-fetch", 2, "medium", "Repeated equivalent requests add round trips and amplify work across concurrent renders.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) {
    const byUrl = new Map<string, CallExpression[]>();
    for (const call of calls(file).filter(isFetchCall)) {
      const arg = call.getArguments()[0]?.getText();
      if (arg && /^(["'`]).*\1$/.test(arg)) byUrl.set(arg, [...(byUrl.get(arg) ?? []), call]);
    }
    for (const [url, nodes] of byUrl) if (nodes.length > 1) out.push(finding(ctx, rule, nodes[1], `Same literal URL is fetched ${nodes.length} times in this file.`));
  }
  return out;
});

function independentAwaitPairs(file: SourceFile): Array<{ node: Node; line: number }> {
  const out: Array<{ node: Node; line: number }> = [];
  for (const block of file.getDescendantsOfKind(SyntaxKind.Block)) {
    const statements = block.getStatements();
    for (let i = 1; i < statements.length; i++) {
      const previous = statements[i - 1];
      const current = statements[i];
      const previousAwaits = previous.getDescendantsOfKind(SyntaxKind.AwaitExpression);
      const currentAwaits = current.getDescendantsOfKind(SyntaxKind.AwaitExpression);
      if (previousAwaits.length !== 1 || currentAwaits.length !== 1) continue;
      if (![SyntaxKind.ExpressionStatement, SyntaxKind.VariableStatement].includes(previous.getKind()) || ![SyntaxKind.ExpressionStatement, SyntaxKind.VariableStatement].includes(current.getKind())) continue;
      const previousText = previousAwaits[0].getExpression().getText();
      const currentText = currentAwaits[0].getExpression().getText();
      if (hasOrderedWrite(previousText + " " + currentText)) continue;
      const previousNames = previous.getDescendantsOfKind(SyntaxKind.VariableDeclaration).flatMap((declaration) => {
        const nameNode = declaration.getNameNode();
        return nameNode.getKind() === SyntaxKind.Identifier ? [nameNode.getText()] : nameNode.getDescendantsOfKind(SyntaxKind.Identifier).map((identifier) => identifier.getText());
      });
      const currentNames = new Set(current.getDescendantsOfKind(SyntaxKind.Identifier).map((identifier) => identifier.getText()));
      if (previousNames.some((name) => currentNames.has(name))) continue;
      out.push({ node: currentAwaits[0], line: currentAwaits[0].getStartLineNumber() });
    }
  }
  return out;
}

export const sequentialAwaitsRule = define("sequential-awaits", 1, "medium", "Independent awaited work in sequence adds each operation's latency to the request path.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const pair of independentAwaitPairs(file)) out.push(finding(ctx, rule, pair.node, "Independent awaited statements are sequenced and can add a request waterfall."));
  return out;
});

export const overuseUseClientRule = define("overuse-use-client", 2, "medium", "A client boundary can ship server-capable data work and its dependency tree to every browser.", (stack) => stack.framework === "next", (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) {
    const text = sourceText(file);
    if (!inClient(file)) continue;
    const clientOnlyApi = /\b(?:useState|useEffect|useLayoutEffect|useRef|useContext|useReducer|useCallback|useMemo|window|document|localStorage|sessionStorage|navigator)\b/.test(text)
      || [...file.getDescendantsOfKind(SyntaxKind.JsxAttribute)].some((attribute) => /^on[A-Z]/.test(attribute.getNameNode().getText()));
    if (!clientOnlyApi) out.push(finding(ctx, rule, file, "Client boundary uses no browser API, React client hook, or event handler and may be server-rendered."));
  }
  return out;
});

export const fullLibraryImportRule = define("full-library-import", 2, "medium", "Whole-package imports can ship code that a route never uses.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) if (inClient(file)) for (const declaration of file.getImportDeclarations()) {
    const module = declaration.getModuleSpecifierValue();
    const clause = declaration.getImportClause();
    const whole = /^(lodash|moment)$/.test(module) && Boolean(clause?.getDefaultImport() || clause?.getNamespaceImport()) || /^react-icons\//.test(module) && Boolean(clause?.getDefaultImport() || clause?.getNamespaceImport());
    if (whole) out.push(finding(ctx, rule, declaration, `Whole-library import from ${module}.`));
  }
  return out;
});

export const unoptimizedImagesRule = define("unoptimized-images", 2, "medium", "Missing intrinsic dimensions delay layout and can increase image bytes on small screens.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const image of [...file.getDescendantsOfKind(SyntaxKind.JsxOpeningElement), ...file.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement)]) {
    if (image.getTagNameNode().getText() !== "img") continue;
    const attrs = image.getAttributes().map((attr) => attr.getText()).join(" ");
    if (!/\bwidth\s*=/.test(attrs) || !/\bheight\s*=/.test(attrs)) out.push(finding(ctx, rule, image, "Image has no explicit width and height."));
  }
  return out;
});

export const blockingScriptsRule = define("blocking-scripts", 2, "medium", "A synchronous external script can block parsing and delay interaction readiness.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const script of [...file.getDescendantsOfKind(SyntaxKind.JsxOpeningElement), ...file.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement)]) {
    if (script.getTagNameNode().getText() !== "script") continue;
    const attrs = script.getAttributes().map((attr) => attr.getText()).join(" ");
    if (/\bsrc\s*=/.test(attrs) && !/\basync\b|\bdefer\b|\bstrategy\s*=/.test(attrs)) out.push(finding(ctx, rule, script, "External script has no async, defer, or framework loading strategy."));
  }
  return out;
});

function unboundedDbListSource(ctx: RuleContext, file: SourceFile): boolean {
  for (const call of calls(file)) {
    const query = name(call) === "findMany" || ctx.stack.orm === "drizzle" && name(call) === "select" && drizzleChain(call).includes(".from(");
    if (!query) continue;
    const text = `${call.getArguments().map((arg) => arg.getText()).join(" ")} ${drizzleChain(call)}`;
    if (!/\b(?:take|limit|first|cursor)\s*:|\.limit\s*\(|\.paginate\s*\(/.test(text)) return true;
  }
  return false;
}

function stateLoadedFromUnboundedApi(ctx: RuleContext, file: SourceFile, stateName: string): boolean {
  const setter = `set${stateName[0]?.toUpperCase()}${stateName.slice(1)}`;
  for (const fetchCall of calls(file).filter(isFetchCall)) {
    const handler = fetchCall.getAncestors().find((node) => handlerMethod(node) && new RegExp(`\\b${setter}\\b`).test(node.getText()));
    if (!handler) continue;
    const argument = fetchCall.getArguments()[0]?.getText() ?? "";
    const url = argument.match(/^["'`]([^"'`?]+)(?:\?[^"'`]*)?["'`]$/)?.[1];
    if (!url?.startsWith("/")) continue;
    const route = ctx.routes.find((candidate) => candidate.route === url.replace(/\/$/, ""));
    const routeFile = route && ctx.project.getSourceFile(resolve(ctx.root, route.file));
    if (routeFile && unboundedDbListSource(ctx, routeFile)) return true;
  }
  return false;
}

export const unvirtualizedListRule = define("unvirtualized-long-list", 2, "medium", "Rendering every row increases DOM size, layout work, and memory as a list grows.", (stack) => stack.supported, (ctx, rule) => {
  const out: Finding[] = [];
  for (const file of ctx.sourceFiles) if (inClient(file)) for (const call of calls(file).filter((item) => name(item) === "map")) {
    const text = sourceText(file);
    if (/react-window|react-virtualized|@tanstack\/virtual|useVirtualizer/.test(text)) continue;
    const receiver = call.getExpression().getKind() === SyntaxKind.PropertyAccessExpression
      ? call.getExpression().asKind(SyntaxKind.PropertyAccessExpression)?.getExpression().getText() ?? ""
      : "";
    const declaration = /^[\w$]+$/.test(receiver) ? file.getDescendantsOfKind(SyntaxKind.VariableDeclaration).find((item) => item.getName() === receiver) : undefined;
    const initializer = declaration?.getInitializer()?.getText() ?? "";
    const literalArraySize = declaration?.getInitializerIfKind(SyntaxKind.ArrayLiteralExpression)?.getElements().length ?? 0;
    const stateSource = /^[\w$]+$/.test(receiver) && stateLoadedFromUnboundedApi(ctx, file, receiver);
    const sourceLooksUnbounded = /\.findMany\s*\(|\.select\s*\(/.test(initializer) && !/\b(?:take|limit|cursor)\s*:|\.limit\s*\(|\.slice\s*\(/.test(initializer);
    const knownLarge = literalArraySize >= 100 || /Array\.from\s*\(\s*\{\s*length\s*:\s*(?:[1-9]\d{2,})\b|new\s+Array\s*\(\s*(?:[1-9]\d{2,})\s*\)/.test(initializer);
    if (!sourceLooksUnbounded && !stateSource && !knownLarge) continue;
    out.push(finding(ctx, rule, call, "Array from an unbounded source or known-large length is rendered with map and has no visible virtualization."));
  }
  return out;
});

export const missingFkIndexRule = define("missing-fk-index", 1, "medium", "Unindexed foreign keys can force scans on joins and relation filters as tables grow.", (stack) => (stack.orm === "prisma" || stack.orm === "drizzle") && stack.database === "postgres", (ctx, rule) => {
  const out: Finding[] = [];
  if (ctx.stack.orm === "drizzle") {
    for (const file of ctx.sourceFiles) {
      const text = sourceText(file);
      if (!/\b(?:pgTable|pgSchema)\s*\(/.test(text)) continue;
      const indexed = new Set<string>();
      for (const match of text.matchAll(/\b(?:index|uniqueIndex)\s*\([^)]*\)\s*\.on\s*\(([^)]*)\)/g)) {
        for (const column of match[1].matchAll(/\.([\w$]+)/g)) indexed.add(column[1]);
      }
      for (const lineMatch of text.matchAll(/^\s*(\w+)\s*:\s*[^,\r\n]*\.references\s*\(/gm)) {
        const column = lineMatch[1];
        if (indexed.has(column)) continue;
        const line = text.slice(0, lineMatch.index ?? 0).split(/\r?\n/).length;
        out.push(findingAtFile(ctx, rule, file.getFilePath(), line, `Drizzle foreign key column ${column} has no matching index.`));
      }
    }
    return out;
  }
  const schema = join(ctx.root, "prisma", "schema.prisma");
  if (!existsSync(schema)) return out;
  const text = readFileSync(schema, "utf8");
  const modelRe = /model\s+(\w+)\s*\{([\s\S]*?)\n\}/g;
  for (const match of text.matchAll(modelRe)) {
    const body = match[2];
    const indexes = new Set([...body.matchAll(/@@(?:index|unique)\s*\(\s*\[([^\]]+)\]/g)].flatMap((entry) => entry[1].split(",").map((part) => part.trim().split(" ")[0])));
    for (const relation of body.matchAll(/@relation\s*\([^)]*fields\s*:\s*\[([^\]]+)\]/g)) for (const foreignKey of relation[1].split(",").map((part) => part.trim())) {
      if (foreignKey && !indexes.has(foreignKey)) {
        const line = text.slice(0, (match.index ?? 0) + match[0].indexOf(relation[0])).split(/\r?\n/).length;
        out.push(findingAtFile(ctx, rule, schema, line, `Foreign key ${foreignKey} on model ${match[1]} has no matching index.`));
      }
    }
  }
  return out;
});

export const serverlessPoolRule = define("serverless-pool", 1, "medium", "Creating a new database client per request can multiply connection pools under serverless concurrency.", (stack) => stack.orm !== "none", (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) if (isApiRoute(ctx, file)) for (const expression of file.getDescendantsOfKind(SyntaxKind.NewExpression)) {
    if (/PrismaClient|Pool|Client/.test(expression.getExpression().getText()) && isCallInsideLoop(expression as unknown as CallExpression)) out.push(finding(ctx, rule, expression, "Database client is constructed in a request handler or repeated execution path."));
    else if (/PrismaClient/.test(expression.getExpression().getText()) && /\b(?:GET|POST|PUT|DELETE)\s*\(/.test(file.getText().slice(0, expression.getStart()))) out.push(finding(ctx, rule, expression, "Prisma client is constructed after a route handler begins."));
  }
  return out;
});

export const regionMismatchRule = define("region-mismatch", 1, "medium", "Cross-region database round trips add latency to every dependent request.", (stack) => stack.database === "postgres" && stack.deploy.includes("vercel.json"), (ctx, rule) => {
  const vercelPath = join(ctx.root, "vercel.json");
  const schemaPath = join(ctx.root, "prisma", "schema.prisma");
  if (!existsSync(vercelPath) || !existsSync(schemaPath)) return [];
  const vercelText = readFileSync(vercelPath, "utf8");
  const schemaText = readFileSync(schemaPath, "utf8");
  let regions: string[] = [];
  try { const config = JSON.parse(vercelText) as { regions?: string[]; functions?: Record<string, { regions?: string[] }> }; regions = [...(config.regions ?? []), ...Object.values(config.functions ?? {}).flatMap((entry) => entry.regions ?? [])]; } catch { return []; }
  const dbRegion = schemaText.match(/(?:aws[-_])?(us-east-1|us-east-2|us-west-1|us-west-2|eu-west-1|eu-west-2|eu-west-3|eu-central-1|ap-southeast-1|ap-southeast-2)/i)?.[1]?.toLowerCase();
  const regionMap: Record<string, string> = { iad1: "us-east-1", cle1: "us-east-2", sfo1: "us-west-1", pdx1: "us-west-2", fra1: "eu-central-1", lhr1: "eu-west-2", cdg1: "eu-west-3", syd1: "ap-southeast-2" };
  if (!dbRegion || !regions.some((region) => regionMap[region.toLowerCase()] && regionMap[region.toLowerCase()] !== dbRegion)) return [];
  return [findingAtFile(ctx, rule, vercelPath, 1, `Deployment region ${regions.join(", ")} does not match the database region hint ${dbRegion}.`, "config")];
});
regionMismatchRule.minEvidence = "config";

export const offsetPaginationRule = define("offset-pagination-large", 2, "medium", "Large offset scans read and discard earlier rows before returning a page.", (stack) => stack.orm !== "none", (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const call of calls(file)) {
    const text = call.getArguments().map((arg) => arg.getText()).join(" ");
    const offsetCall = name(call) === "offset" && (/^\d+$/.test(call.getArguments()[0]?.getText() ?? "") ? Number(call.getArguments()[0]?.getText()) >= 100 : Boolean(call.getArguments()[0]));
    if (/\b(?:skip|offset)\s*:/.test(text) || offsetCall) out.push(finding(ctx, rule, call, "Query uses offset pagination; scan cost grows with the page offset."));
  }
  return out;
});

export const overFetchingRule = define("over-fetching", 2, "medium", "Loading full records or deep relations transfers and hydrates fields the route may not need.", (stack) => stack.orm !== "none", (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const call of calls(file)) {
    if (ctx.stack.orm === "drizzle" && name(call) === "select" && drizzleChain(call).includes(".from(")) {
      if (call.getArguments().length === 0) out.push(finding(ctx, rule, call, "Drizzle query selects every column instead of a narrow projection."));
      continue;
    }
    if (!/^(findMany|findFirst|findUnique|findOne)$/.test(name(call))) continue;
    const text = call.getArguments().map((arg) => arg.getText()).join(" ");
    if (/\binclude\s*:\s*\{[^}]*\w+\s*:\s*\{/.test(text) || !/\bselect\s*:/.test(text)) out.push(finding(ctx, rule, call, "ORM query loads whole records or nested relations without a narrow select."));
  }
  return out;
});

export const publicCacheRule = define("public-cache-of-user-data", 1, "high", "A shared cache can serve one user's response to another request when session data affects the body.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) {
    const text = sourceText(file);
    const cacheHeader = file.getDescendants().find((node) => node.getKind() === SyntaxKind.StringLiteral && /cache-control/i.test(node.getText()));
    if (/public\s*,\s*max-age|s-maxage\s*=|public/i.test(text) && /cookies\(|getServerSession|session\.user|currentUser|userId/.test(text) && /Cache-Control|cache\s*:\s*["']force-cache/.test(text)) out.push(finding(ctx, rule, cacheHeader ?? file, "Shared or public response caching is combined with session-dependent data.", "critical"));
  }
  return out;
});

export const retryNoBackoffRule = define("retry-no-backoff", 2, "medium", "Immediate retries can synchronize failures and multiply request load during an outage.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const loop of [...file.getDescendantsOfKind(SyntaxKind.WhileStatement), ...file.getDescendantsOfKind(SyntaxKind.ForStatement)]) {
    const text = loop.getText();
    if (/fetch\s*\(|\.retry\s*\(|retryCount|attempts/.test(text) && !/setTimeout|sleep\s*\(|backoff|jitter|Retry-After/i.test(text)) out.push(finding(ctx, rule, loop, "Retry loop has no visible delay, jitter, Retry-After handling, or cap."));
  }
  return out;
});

export const cacheNoInvalidationRule = define("cache-no-invalidation", 2, "medium", "Cached values can remain stale after writes if no tag, path, or cache entry is invalidated.", (stack) => stack.framework === "next", (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) {
    const text = sourceText(file);
    const mutation = calls(file).find((call) => /\.(?:create|update|delete|upsert)\s*\(/.test(call.getText()));
    if (/unstable_cache|\bcache\s*\(/.test(text) && mutation && !/revalidatePath|revalidateTag|updateTag|\.invalidate\s*\(/.test(text)) out.push(finding(ctx, rule, mutation, "Cached data and mutations appear together without a visible invalidation call."));
  }
  return out;
});

export const cpuWorkRule = define("cpu-work-in-handler", 2, "medium", "Synchronous CPU-heavy work holds the event loop and delays unrelated requests on the same worker.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) if (isApiRoute(ctx, file)) for (const call of calls(file)) {
    if (/^(pbkdf2Sync|scryptSync|bcryptSync|argon2Sync|gzipSync|deflateSync)$/.test(name(call)) || (isCallInsideLoop(call) && /JSON\.(?:stringify|parse)/.test(call.getExpression().getText()))) out.push(finding(ctx, rule, call, "Synchronous CPU-heavy operation runs in a request handler."));
  }
  return out;
});

function llmCall(call: CallExpression): boolean { return /^(create|generateText|generateObject|streamText|streamObject)$/.test(name(call)) && /(?:\.messages\.create|\.chat\.completions\.create|generateText|generateObject|streamText|streamObject)/.test(call.getExpression().getText()); }
export const nonStreamingLlmRule = define("non-streaming-llm-response", 1, "medium", "Buffering a model response delays the first visible token and keeps the request occupied until completion.", (stack) => stack.aiSdk.length > 0, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) {
    const text = sourceText(file);
    if (calls(file).some(llmCall) && /Response\.json|\.text\s*\)|\.content\[0\]/.test(text) && !/streamText|StreamingTextResponse|toDataStreamResponse|textStream/.test(text)) out.push(finding(ctx, rule, calls(file).find(llmCall)!, "LLM output is buffered before it is returned to the client."));
  }
  return out;
});

export const noUpstreamCancelRule = define("no-upstream-cancel", 1, "medium", "Inference can continue consuming provider capacity after the client disconnects.", (stack) => stack.aiSdk.length > 0, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const call of calls(file).filter(llmCall)) {
    const fn = call.getAncestors().find(handlerMethod);
    if (fn && !hasSignal(fn.getText())) out.push(finding(ctx, rule, call, "Upstream model request has no visible client disconnect signal."));
  }
  return out;
});

export const unboundedHistoryRule = define("unbounded-history", 2, "medium", "Growing conversation history increases latency and token cost on every later turn.", (stack) => stack.aiSdk.length > 0, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const call of calls(file).filter(llmCall)) {
    const text = call.getText();
    if (/messages|history|conversation/i.test(text) && !/\.slice\s*\(|maxTokens|tokenLimit|truncate|last\s*:\s*\d+/i.test(text)) out.push(finding(ctx, rule, call, "Model call passes conversation history without a visible length or token bound."));
  }
  return out;
});

export const duplicateLlmCallsRule = define("duplicate-llm-calls", 2, "medium", "Repeated model requests multiply latency and spend for the same user action.", (stack) => stack.aiSdk.length > 0, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) {
    const llm = calls(file).filter(llmCall);
    if (llm.length > 1) out.push(finding(ctx, rule, llm[1], `File contains ${llm.length} model calls with no visible deduplication.`));
    else if (llm.length === 1 && isCallInsideLoop(llm[0])) out.push(finding(ctx, rule, llm[0], "Model request runs inside a repeated execution path."));
  }
  return out;
});

export const llmTimeoutAnd429Rule = define("llm-no-timeout-or-429-handling", 1, "medium", "Unbounded provider waits occupy request capacity, and unhandled 429 responses can trigger retry pressure.", (stack) => stack.aiSdk.length > 0, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const call of calls(file).filter(llmCall)) {
    const text = call.getText();
    const fnText = call.getAncestors().find(handlerMethod)?.getText() ?? text;
    if (!hasTimeoutOrSignal(call) && !/\btimeout\s*:/.test(fnText) && !/status\s*===?\s*429|\.status\s*==?\s*429|Retry-After/i.test(fnText)) out.push(finding(ctx, rule, call, "Model request has no visible timeout or 429/failure handling."));
  }
  return out;
});

export const unboundedPromiseAllRule = define("unbounded-promise-all", 1, "medium", "Unbounded parallel fan-out can saturate database pools and upstream quotas at larger input sizes.", (stack) => stack.supported, (ctx, rule) => {
  const out = [];
  for (const file of ctx.sourceFiles) for (const call of calls(file).filter((item) => item.getExpression().getText() === "Promise.all")) {
    const text = call.getArguments().map((arg) => arg.getText()).join(" ");
    if (/\.map\s*\(/.test(text) && !/p-limit|Bottleneck|limit\s*\(|concurrency|chunk|batch/i.test(text)) out.push(finding(ctx, rule, call, "Promise.all fans out across a mapped collection without a concurrency bound."));
  }
  return out;
});

function drizzleChain(call: CallExpression): string {
  let current: Node = call;
  while (true) {
    const parent = current.getParent();
    if (!parent || ![SyntaxKind.CallExpression, SyntaxKind.PropertyAccessExpression, SyntaxKind.ElementAccessExpression, SyntaxKind.ParenthesizedExpression].includes(parent.getKind())) break;
    current = parent;
  }
  return current.getText();
}

function ignoredUnboundedQueryFile(file: SourceFile, root: string): boolean {
  const path = relative(root, file.getFilePath()).split(sep).join("/").toLowerCase();
  return path.split("/").some((part) => ["export", "seed", "seeds", "script", "scripts", "migration", "migrations"].includes(part));
}

function ownerScopedQuery(text: string): boolean {
  return /\b(?:userId|ownerId|accountId|workspaceId|tenantId)\b/.test(text);
}

export const unboundedQueryRule = define("unbounded-query", 1, "high", "A list query without a result bound can grow in memory and database work with the table.", (stack) => stack.orm !== "none", (ctx, rule) => {
  const out: Finding[] = [];
  for (const file of ctx.sourceFiles) {
    if (ignoredUnboundedQueryFile(file, ctx.root)) continue;
    for (const call of calls(file)) {
      const queryName = name(call);
      const drizzleSelect = ctx.stack.orm === "drizzle" && queryName === "select" && drizzleChain(call).includes(".from(");
      if (!drizzleSelect && queryName !== "findMany") continue;
      const chain = drizzleSelect ? drizzleChain(call) : "";
      const text = `${call.getArguments().map((arg) => arg.getText()).join(" ")} ${chain}`;
      if (/\b(?:take|limit|first|cursor)\s*:|\.limit\s*\(|\.paginate\s*\(/.test(text)) continue;
      const ownerScoped = ownerScopedQuery(text);
      const result = finding(ctx, rule, call, ownerScoped
        ? "Owner-scoped list query is unbounded; per-owner scope lowers exposure but results can still grow."
        : "List query has no visible take, limit, cursor, or pagination bound.");
      if (ownerScoped) { result.confidence = "medium"; result.severity = "medium"; }
      out.push(result);
    }
  }
  return out;
});

export const m2Rules: RuleDefinition[] = [
  requestNoAbortRule, searchNoDebounceRule, staleResponseRaceRule, duplicateFetchRule,
  sequentialAwaitsRule, overuseUseClientRule, fullLibraryImportRule, unoptimizedImagesRule,
  blockingScriptsRule, unvirtualizedListRule, missingFkIndexRule, serverlessPoolRule,
  regionMismatchRule, offsetPaginationRule, overFetchingRule, publicCacheRule,
  retryNoBackoffRule, cacheNoInvalidationRule, cpuWorkRule, nonStreamingLlmRule,
  noUpstreamCancelRule, unboundedHistoryRule, duplicateLlmCallsRule, llmTimeoutAnd429Rule,
  unboundedPromiseAllRule, unboundedQueryRule,
];
