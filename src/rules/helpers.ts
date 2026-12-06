import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";
import { SyntaxKind, type CallExpression, type Node } from "ts-morph";
import type { Finding, RuleContext, RuleDefinition } from "./types.js";

export function fileHash(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

export function fileRoute(ctx: RuleContext, filePath: string): string {
  return ctx.routes.find((route) => route.file === relative(ctx.root, filePath).split(sep).join("/"))?.route ?? "(shared)";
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
    if (parent.getKind() === SyntaxKind.FunctionDeclaration || parent.getKind() === SyntaxKind.ArrowFunction || parent.getKind() === SyntaxKind.MethodDeclaration) return false;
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
