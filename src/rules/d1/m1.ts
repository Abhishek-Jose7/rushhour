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
      for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
        const sdkRequest = /\.messages\.create|\.chat\.completions\.create|\.responses\.create|\b(?:generateText|generateObject|streamText|streamObject)\b/.test(call.getExpression().getText());
        if ((!isFetchCall(call) && !(ctx.stack.aiSdk.length > 0 && sdkRequest)) || hasTimeoutOrSignal(call)) continue;
        findings.push(finding(ctx, this, call, "Outbound fetch or AI SDK call has no visible timeout or abort signal."));
      }
    }
    return findings;
  },
};

export function hasBoundedSignal(call: CallExpression): boolean {
  return hasTimeoutOrSignal(call);
}
