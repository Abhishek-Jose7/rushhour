import { SyntaxKind, type CallExpression } from "ts-morph";
import type { RuleDefinition } from "../types.js";
import { finding, hasTimeoutOrSignal, isCallInsideLoop, isFetchCall } from "../helpers.js";

export const nPlusOneRule: RuleDefinition = {
  family: "n-plus-one", tier: 1, minEvidence: "static", confidence: "high",
  appliesWhen: (stack) => stack.supported && stack.orm !== "none",
  whyItHurts: "A database round trip per loop iteration multiplies latency and load with result size.",
  fixRecipe: "references/rules/n-plus-one.md",
  detect(ctx) {
    const findings = [];
    for (const sourceFile of ctx.sourceFiles) {
      for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
        const name = call.getExpression().getText().split(".").pop() ?? "";
        if (!/^(findMany|findFirst|findUnique|findOne|query|execute|select|\$queryRaw|\$executeRaw)$/i.test(name) || !isCallInsideLoop(call)) continue;
        findings.push(finding(ctx, this, call, "Database query runs inside an iteration."));
      }
    }
    return findings;
  },
};

export const missingTimeoutRule: RuleDefinition = {
  family: "missing-timeout", tier: 1, minEvidence: "static", confidence: "medium",
  appliesWhen: (stack) => stack.supported,
  whyItHurts: "A stalled upstream can hold a request open and consume a connection or serverless slot.",
  fixRecipe: "references/rules/missing-timeout.md",
  detect(ctx) {
    const findings = [];
    for (const sourceFile of ctx.sourceFiles) {
      const groups = new Map<string, CallExpression[]>();
      for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
        const sdkRequest = /\.messages\.create|\.chat\.completions\.create|\.responses\.create|\b(?:generateText|generateObject|streamText|streamObject)\b/.test(call.getExpression().getText());
        if (!isFetchCall(call) && !(ctx.stack.aiSdk.length > 0 && sdkRequest)) continue;
        const expression = call.getExpression().getText();
        const client = isFetchCall(call) ? "fetch" : expression.match(/^([\w$]+)/)?.[1] ?? "ai-client";
        const configured = !isFetchCall(call) && new RegExp(`(?:const|let|var)\\s+${client}\\s*=\\s*new\\s+[\\w$.]+\\s*\\([^)]*\\btimeout\\s*:`).test(sourceFile.getFullText());
        if (configured || hasTimeoutOrSignal(call)) continue;
        groups.set(client, [...(groups.get(client) ?? []), call]);
      }
      for (const [client, calls] of groups) findings.push(finding(ctx, this, calls[0], client === "fetch"
        ? `${calls.length} fetch calls in this file have no visible timeout or abort signal.`
        : `${calls.length} calls through ${client} in this file have no visible timeout or abort signal.`));
    }
    return findings;
  },
};

export function hasBoundedSignal(call: CallExpression): boolean {
  return hasTimeoutOrSignal(call);
}
