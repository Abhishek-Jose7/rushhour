import { SyntaxKind } from "ts-morph";
import { relative, sep } from "node:path";
import { finding } from "../helpers.js";
import type { RuleDefinition } from "../types.js";

export const healthChecksRule: RuleDefinition = {
  family: "health-checks",
  tier: 1,
  minEvidence: "static",
  confidence: "high",
  appliesWhen: (stack) => stack.supported,
  whyItHurts: "Database and upstream calls in health probes add load to the dependency being checked and can slow orchestration decisions.",
  fixRecipe: "references/rules/health-checks.md",
  detect(ctx) {
    const findings = [];
    for (const route of ctx.routes.filter((entry) => entry.kind === "api" && /(?:health|healthz|ready|readiness|live|liveness)/i.test(entry.route))) {
      const file = ctx.sourceFiles.find((sourceFile) => relative(ctx.root, sourceFile.getFilePath()).split(sep).join("/") === route.file);
      if (!file) continue;
      const call = file.getDescendantsOfKind(SyntaxKind.CallExpression).find((node) => {
        const name = node.getExpression().getText().split(".").pop() ?? "";
        return /^(findMany|findFirst|findUnique|query|execute|select|\$queryRaw|\$executeRaw)$/.test(name) || node.getExpression().getText() === "fetch";
      });
      if (call) findings.push(finding(ctx, this, call, "Health/readiness probe performs a database or upstream request."));
    }
    return findings;
  },
};
