import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";
import { SyntaxKind, type CallExpression, type Node } from "ts-morph";
import type { Finding, RuleContext, RuleDefinition } from "./types.js";

export function fileHash(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

export function fileRoute(ctx: RuleContext, filePath: string): string {
  const relativeFile = relative(ctx.root, filePath).split(sep).join("/");
  const direct = ctx.routes.find((route) => route.file === relativeFile);
  if (direct) return direct.route;
  const routes = ctx.sourceRoutes?.get(relativeFile) ?? [];
  if (routes.length === 1) return routes[0];
  if (routes.length > 1) return `(shared; reachable from ${routes.length} routes: ${routes.slice(0, 3).join(", ")}${routes.length > 3 ? ", …" : ""})`;
  return "(shared)";
}

export function finding(ctx: RuleContext, rule: RuleDefinition, node: Node, message: string, severity: Finding["severity"] = "high"): Finding {
  const filePath = node.getSourceFile().getFilePath();
  return {
    ruleId: rule.family,
    family: rule.family,
    tier: rule.tier,
    severity,
    confidence: rule.confidence,
    evidenceLevel: rule.minEvidence,
    evidence: { file: relative(ctx.root, filePath).split(sep).join("/"), line: node.getStartLineNumber(), hash: fileHash(filePath) },
    route: fileRoute(ctx, filePath),
    message,
    whyItHurts: rule.whyItHurts,
  };
}

export function findingAtFile(ctx: RuleContext, rule: RuleDefinition, filePath: string, line: number, message: string, evidenceLevel: Finding["evidenceLevel"] = "static", severity: Finding["severity"] = "high"): Finding {
  return {
    ruleId: rule.family,
    family: rule.family,
    tier: rule.tier,
    severity,
    confidence: rule.confidence,
    evidenceLevel,
    evidence: { file: relative(ctx.root, filePath).split(sep).join("/"), line, hash: fileHash(filePath) },
    route: fileRoute(ctx, filePath),
    message,
    whyItHurts: rule.whyItHurts,
  };
}

export function isCallInsideLoop(node: CallExpression): boolean {
  let parent: Node | undefined = node.getParent();
  while (parent) {
    if (parent.getKind() === SyntaxKind.ForStatement || parent.getKind() === SyntaxKind.ForOfStatement || parent.getKind() === SyntaxKind.ForInStatement || parent.getKind() === SyntaxKind.WhileStatement || parent.getKind() === SyntaxKind.DoStatement || (parent.getKind() === SyntaxKind.CallExpression && /^(forEach|map|flatMap)$/.test((parent as CallExpression).getExpression().getText().split(".").pop() ?? ""))) return true;
    if (parent.getKind() === SyntaxKind.FunctionDeclaration || parent.getKind() === SyntaxKind.ArrowFunction || parent.getKind() === SyntaxKind.MethodDeclaration || parent.getKind() === SyntaxKind.FunctionExpression) {
      const callback = parent.getParent();
      if (callback?.getKind() === SyntaxKind.CallExpression && /^(forEach|map|flatMap)$/.test((callback as CallExpression).getExpression().getText().split(".").pop() ?? "")) return true;
      return false;
    }
    parent = parent.getParent();
  }
  return false;
}

export function isFetchCall(node: CallExpression): boolean {
  return node.getExpression().getText() === "fetch" || node.getExpression().getText().endsWith(".fetch");
}

export function hasTimeoutOrSignal(node: CallExpression): boolean {
  const args = node.getArguments().map((arg) => arg.getText()).join(",");
  return /\bsignal\s*:|AbortSignal\.(?:timeout|any)|\btimeout\s*:/.test(args);
}

export function hasOrderedWrite(text: string): boolean {
  const withoutModelRequests = text.replace(/\.(?:messages|responses|chat\.completions)\.create\s*\(/gi, ".modelRequest(");
  return /\b(?:sync|synchronize|refresh|ensure|write|save|persist|mutate|insert|update|delete|upsert|remove|publish|enqueue|send|execute|create)\w*\s*\(|\b(?:INSERT|UPDATE|DELETE)\b/i.test(withoutModelRequests)
    || /\bfetch\s*\([\s\S]{0,300}\bmethod\s*:\s*["'](?:POST|PUT|PATCH|DELETE)["']/i.test(withoutModelRequests);
}
