import { dirname, relative, resolve, sep } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { Node, SyntaxKind, type CallExpression, type Node as MorphNode, type Project, type SourceFile } from "ts-morph";
import type { RouteInventory } from "./types.js";
import { hasOrderedWrite } from "../rules/helpers.js";

const dbCall = /^(findMany|findFirst|findUnique|findOne|create|update|delete|upsert|query|execute|select|insert|updateTable|deleteFrom|\$queryRaw|\$executeRaw)$/i;
const heavyPackage = /^(lodash|moment|@fortawesome\/free-solid-svg-icons|react-icons)$/;

export function routeFromFile(filePath: string, root: string): { route: string; kind: RouteInventory["kind"] } | undefined {
  const path = relative(root, filePath).split(sep).join("/");
  const app = path.match(/^(?:src\/)?app\/(.+)\/(page|route)\.[cm]?[jt]sx?$/);
  if (app) {
    const routePath = app[1].replace(/\/(page|route)$/, "").split("/").filter((segment) => !/^\([^/]+\)$/.test(segment) && !segment.startsWith("@")).join("/").replace(/\[[^/]+\]/g, ":param");
    return { route: routePath ? `/${routePath}` : "/", kind: app[2] === "route" ? "api" : "page" };
  }
  const rootApp = path.match(/^(?:src\/)?app\/(page|route)\.[cm]?[jt]sx?$/);
  if (rootApp) return { route: "/", kind: rootApp[1] === "route" ? "api" : "page" };
  const page = path.match(/^(?:src\/)?pages\/(.+)\.[cm]?[jt]sx?$/);
  if (page && !/^_(?:app|document)(?:\/|$)/.test(page[1])) {
    const routePath = page[1] === "index" ? "" : page[1].replace(/\/index$/, "");
    return { route: `/${routePath.replace(/\[[^/]+\]/g, ":param")}`, kind: page[1].startsWith("api/") ? "api" : "page" };
  }
  return undefined;
}

function isClient(file: SourceFile): boolean {
  return /^\s*["']use client["']\s*;?/m.test(file.getFullText());
}

function sequentialAwaitCount(file: SourceFile): number {
  let count = 0;
  for (const block of file.getDescendantsOfKind(SyntaxKind.Block)) {
    const statements = block.getStatements();
    for (let index = 1; index < statements.length; index++) {
      const previous = statements[index - 1];
      const current = statements[index];
      const previousAwaits = previous.getDescendantsOfKind(SyntaxKind.AwaitExpression);
      const currentAwaits = current.getDescendantsOfKind(SyntaxKind.AwaitExpression);
      if (previousAwaits.length !== 1 || currentAwaits.length !== 1) continue;
      if (![SyntaxKind.ExpressionStatement, SyntaxKind.VariableStatement].includes(previous.getKind()) || ![SyntaxKind.ExpressionStatement, SyntaxKind.VariableStatement].includes(current.getKind())) continue;
      if (hasOrderedWrite(previousAwaits[0].getExpression().getText() + " " + currentAwaits[0].getExpression().getText())) continue;
      const priorNames = previous.getDescendantsOfKind(SyntaxKind.VariableDeclaration).flatMap((declaration) => {
        const nameNode = declaration.getNameNode();
        return nameNode.getKind() === SyntaxKind.Identifier ? [nameNode.getText()] : nameNode.getDescendantsOfKind(SyntaxKind.Identifier).map((identifier) => identifier.getText());
      }).filter((name) => /^[\w$]+$/.test(name));
      const currentNames = new Set(current.getDescendantsOfKind(SyntaxKind.Identifier).map((identifier) => identifier.getText()));
      if (priorNames.some((name) => currentNames.has(name))) continue;
      count++;
    }
  }
  return count;
}

interface PathAlias {
  prefix: string;
  suffix: string;
  targets: string[];
  base: string;
}

function stripJsonComments(source: string): string {
  let output = "";
  let inString = false;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  const text = source.replace(/^\uFEFF/, "");
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    const next = text[index + 1];
    if (inString) {
      output += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
    } else if (lineComment) {
      if (character === "\n" || character === "\r") { output += character; lineComment = false; }
      else output += " ";
    } else if (blockComment) {
      if (character === "*" && next === "/") { output += "  "; index++; blockComment = false; }
      else output += character === "\n" || character === "\r" ? character : " ";
    } else if (character === '"') { output += character; inString = true; }
    else if (character === "/" && next === "/") { output += "  "; index++; lineComment = true; }
    else if (character === "/" && next === "*") { output += "  "; index++; blockComment = true; }
    else output += character;
  }
  return output.replace(/,\s*([}\]])/g, "$1");
}

function readPathAliases(root: string): PathAlias[] {
  for (const name of ["tsconfig.json", "jsconfig.json"]) {
    const configPath = resolve(root, name);
    if (!existsSync(configPath)) continue;
    let compiler: { baseUrl?: string; paths?: Record<string, string[]> } | undefined;
    try {
      const parsed = JSON.parse(stripJsonComments(readFileSync(configPath, "utf8"))) as { compilerOptions?: { baseUrl?: string; paths?: Record<string, string[]> } };
      compiler = parsed.compilerOptions;
    } catch { continue; }
    if (!compiler?.paths) continue;
    const base = resolve(root, compiler.baseUrl ?? ".");
    return Object.entries(compiler.paths).map(([pattern, targets]) => {
      const star = pattern.indexOf("*");
      return { prefix: star < 0 ? pattern : pattern.slice(0, star), suffix: star < 0 ? "" : pattern.slice(star + 1), targets, base };
    });
  }
  return [];
}

function importCandidates(project: Project, base: string): SourceFile | undefined {
  const extensions = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"];
  const hasExtension = /\.[cm]?[jt]sx?$/.test(base);
  const candidates = hasExtension ? [base] : [base, ...extensions.map((extension) => `${base}${extension}`), ...extensions.map((extension) => resolve(base, `index${extension}`))];
  return candidates.map((candidate) => project.getSourceFile(resolve(candidate))).find(Boolean);
}

function importTargets(specifier: string, currentPath: string, root: string, aliases: PathAlias[]): string[] {
  if (specifier.startsWith(".")) return [resolve(dirname(currentPath), specifier)];
  const mapped: string[] = [];
  for (const alias of aliases) {
    if (!specifier.startsWith(alias.prefix) || !specifier.endsWith(alias.suffix)) continue;
    const middle = specifier.slice(alias.prefix.length, specifier.length - alias.suffix.length || undefined);
    for (const target of alias.targets) mapped.push(resolve(alias.base, target.replace("*", middle)));
  }
  if (mapped.length) return mapped;
  if (specifier.startsWith("@/")) return [resolve(root, "src", specifier.slice(2)), resolve(root, specifier.slice(2))];
  return [];
}

function importTree(project: Project, entry: SourceFile, root: string, aliases: PathAlias[]): SourceFile[] {
  const visited = new Map<string, SourceFile>();
  const queue = [entry];
  while (queue.length) {
    const current = queue.shift()!;
    const currentPath = resolve(current.getFilePath());
    if (visited.has(currentPath)) continue;
    visited.set(currentPath, current);
    for (const declaration of current.getImportDeclarations()) {
      const specifier = declaration.getModuleSpecifierValue();
      const imported = importTargets(specifier, currentPath, root, aliases).map((base) => importCandidates(project, base)).find(Boolean);
      if (imported) queue.push(imported);
    }
  }
  return [...visited.values()];
}

function functionBody(node: MorphNode): MorphNode | undefined {
  if (Node.isFunctionDeclaration(node) || Node.isMethodDeclaration(node) || Node.isArrowFunction(node) || Node.isFunctionExpression(node)) return node.getBody();
  if (Node.isVariableDeclaration(node)) {
    const initializer = node.getInitializer();
    if (Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer)) return initializer.getBody();
  }
  return undefined;
}

function exportedEntryBodies(file: SourceFile): MorphNode[] {
  const declarations = [...file.getExportedDeclarations().values()].flat();
  return declarations.map(functionBody).filter((body): body is MorphNode => Boolean(body));
}

function invokedCallback(node: MorphNode): boolean {
  const parent = node.getParent();
  if (!Node.isCallExpression(parent)) return false;
  const name = parent.getExpression().getText().split(".").pop() ?? "";
  if (parent.getExpression() === node) return true; // IIFE
  return parent.getArguments().includes(node) && /^(map|flatMap|forEach|reduce|reduceRight|filter|some|every|then|catch|finally)$/.test(name);
}

function callsOnExecutedPath(body: MorphNode): CallExpression[] {
  const calls: CallExpression[] = [];
  const visit = (node: MorphNode, isRoot = false) => {
    if (!isRoot && Node.isFunctionLikeDeclaration(node) && !invokedCallback(node)) return;
    if (Node.isCallExpression(node)) calls.push(node);
    node.forEachChild((child) => visit(child));
  };
  visit(body, true);
  return calls;
}

function callTargetBodies(call: CallExpression): MorphNode[] {
  let symbol = call.getExpression().getSymbol();
  if (symbol) symbol = symbol.getAliasedSymbol() ?? symbol;
  return (symbol?.getDeclarations() ?? []).map(functionBody).filter((body): body is MorphNode => Boolean(body));
}

function routeHandlerDbCalls(file: SourceFile): number {
  const queue = exportedEntryBodies(file);
  const visitedBodies = new Set<string>();
  let count = 0;
  while (queue.length) {
    const body = queue.shift()!;
    const source = body.getSourceFile();
    const bodyKey = `${source.getFilePath()}:${body.getStart()}`;
    if (visitedBodies.has(bodyKey)) continue;
    visitedBodies.add(bodyKey);
    for (const call of callsOnExecutedPath(body)) {
      const method = call.getExpression().getText().split(".").pop() ?? "";
      if (dbCall.test(method)) {
        count++;
        continue;
      }
      queue.push(...callTargetBodies(call));
    }
  }
  return count;
}

function implicitParents(project: Project, sourceFile: SourceFile, detectedKind: RouteInventory["kind"], root: string): SourceFile[] {
  if (detectedKind !== "page") return [];
  const relativePath = relative(root, sourceFile.getFilePath()).split(sep).join("/");
  const parents: SourceFile[] = [];
  if (/^(?:src\/)?app\//.test(relativePath)) {
    const appPrefix = relativePath.startsWith("src/app/") ? "src/app" : "app";
    const dir = relativePath.slice(0, relativePath.lastIndexOf("/"));
    const dirs = dir.split("/");
    let current = "";
    for (const part of dirs) {
      current = current ? `${current}/${part}` : part;
      if (current === appPrefix || current.startsWith(`${appPrefix}/`)) {
        for (const extension of ["tsx", "ts", "jsx", "js"]) {
          const candidate = project.getSourceFile(resolve(root, `${current}/layout.${extension}`));
          if (candidate) { parents.push(candidate); break; }
        }
      }
    }
  } else if (/^(?:src\/)?pages\//.test(relativePath)) {
    const pagesPrefix = relativePath.startsWith("src/pages/") ? "src/pages" : "pages";
    for (const extension of ["tsx", "ts", "jsx", "js"]) {
      const candidate = project.getSourceFile(resolve(root, `${pagesPrefix}/_app.${extension}`));
      if (candidate) { parents.push(candidate); break; }
    }
  }
  return parents;
}

export interface RouteInventoryResult {
  routes: RouteInventory[];
  sourceRoutes: Map<string, string[]>;
}

export function inventoryRoutes(project: Project, sourceFiles: SourceFile[], root: string): RouteInventoryResult {
  const routes: RouteInventory[] = [];
  const sourceRoutes = new Map<string, Set<string>>();
  const aliases = readPathAliases(root);
  for (const sourceFile of sourceFiles) {
    const sourceText = sourceFile.getFullText();
    const relativeFile = relative(root, sourceFile.getFilePath()).split(sep).join("/");
    const actionFile = /^\s*["']use server["']\s*;?/m.test(sourceText) || /function\s+\w+\s*\([^)]*\)\s*\{\s*["']use server["']/.test(sourceText);
    const detected = routeFromFile(sourceFile.getFilePath(), root) ?? (actionFile ? { route: `action:${relativeFile.replace(/\.[^.]+$/, "")}`, kind: "action" as const } : undefined);
    if (!detected) continue;
    const tree = [...new Map([sourceFile, ...implicitParents(project, sourceFile, detected.kind, root)].flatMap((entry) => importTree(project, entry, root, aliases)).map((entry) => [resolve(entry.getFilePath()), entry])).values()];
    for (const entry of tree) {
      const relativePath = relative(root, entry.getFilePath()).split(sep).join("/");
      const reachable = sourceRoutes.get(relativePath) ?? new Set<string>();
      reachable.add(detected.route);
      sourceRoutes.set(relativePath, reachable);
    }
    const dbCalls = routeHandlerDbCalls(sourceFile);
    const reachableDbCalls = tree.reduce((total, file) => total + file.getDescendantsOfKind(SyntaxKind.CallExpression).filter((node) => dbCall.test(node.getExpression().getText().split(".").pop() ?? "")).length, 0);
    const outboundFetches = tree.reduce((total, file) => total + file.getDescendantsOfKind(SyntaxKind.CallExpression).filter((node) => node.getExpression().getText() === "fetch").length, 0);
    const sequentialAwaits = tree.reduce((total, file) => total + sequentialAwaitCount(file), 0);
    const clientComponents = tree.filter(isClient).length;
    const heavyImports = tree.reduce((total, file) => total + file.getImportDeclarations().filter((item) => heavyPackage.test(item.getModuleSpecifierValue())).length, 0);
    const importance = detected.route === "/" ? 4
      : /(?:^|\/)(?:auth|sign-in|sign-up|dashboard|jobs|resumes|applications|profile|bank|settings|cover-letters|chat)(?:\/|$)/i.test(detected.route) ? 3
        : /users|posts|search|\/api\//i.test(detected.route) ? 2 : 1;
    routes.push({
      ...detected,
      file: relative(root, sourceFile.getFilePath()).split(sep).join("/"),
      dbCalls,
      reachableDbCalls,
      outboundFetches,
      sequentialAwaits,
      clientComponents,
      heavyImports,
      priority: importance,
    });
  }
  return {
    routes: routes.sort((a, b) => b.priority - a.priority || a.route.localeCompare(b.route) || a.file.localeCompare(b.file)),
    sourceRoutes: new Map([...sourceRoutes.entries()].map(([file, reachable]) => [file, [...reachable].sort()])),
  };
}
