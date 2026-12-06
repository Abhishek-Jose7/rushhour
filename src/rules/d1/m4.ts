import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PRODUCT_NAME } from "../../product.js";
import type { BudgetConfig } from "../../state/state.js";
import { findingAtFile } from "../helpers.js";
import type { RuleContext, RuleDefinition } from "../types.js";

const defaults: BudgetConfig["defaults"] = {
  maxDbCalls: 5,
  maxOutboundFetches: 5,
  maxSequentialAwaits: 3,
  maxClientComponents: 2,
  maxHeavyImports: 0,
};

const checks: Array<{ key: keyof BudgetConfig["defaults"]; label: string; severity: "high" | "medium" }> = [
  { key: "maxDbCalls", label: "database calls", severity: "high" },
  { key: "maxOutboundFetches", label: "outbound fetches", severity: "medium" },
  { key: "maxSequentialAwaits", label: "sequential awaits", severity: "high" },
  { key: "maxClientComponents", label: "client components", severity: "medium" },
  { key: "maxHeavyImports", label: "heavy imports", severity: "medium" },
];

export const budgetsAndCiRule: RuleDefinition = {
  family: "budgets-and-ci",
  tier: 1,
  minEvidence: "config",
  confidence: "high",
  appliesWhen: (stack) => stack.supported,
  whyItHurts: "Static route budgets catch growth in database, network, client, and waterfall work before it merges.",
  fixRecipe: "references/rules/budgets-and-ci.md",
  detect(ctx) {
    const budgetPath = join(ctx.root, `.${PRODUCT_NAME}`, "budgets.json");
    if (!existsSync(budgetPath)) return [];
    const text = readFileSync(budgetPath, "utf8");
    let config: BudgetConfig;
    try { config = JSON.parse(text) as BudgetConfig; }
    catch { return [findingAtFile(ctx, this, budgetPath, 1, "Budget JSON is invalid; route budget status is unverified.", "config", "medium")]; }
    const findings = [];
    for (const route of ctx.routes) {
      const configured = config.routes?.[route.route] ?? {};
      const limits = { ...defaults, ...(config.defaults ?? {}), ...configured };
      const measurements: Record<keyof BudgetConfig["defaults"], number> = {
        maxDbCalls: route.dbCalls,
        maxOutboundFetches: route.outboundFetches,
        maxSequentialAwaits: route.sequentialAwaits,
        maxClientComponents: route.clientComponents,
        maxHeavyImports: route.heavyImports,
      };
      for (const check of checks) {
        const observed = measurements[check.key];
        const limit = limits[check.key];
        if (typeof limit !== "number" || observed <= limit) continue;
        const routeLine = route.route === "/" ? 1 : text.split(/\r?\n/).findIndex((line) => line.includes(`${JSON.stringify(route.route)}:`)) + 1;
        const finding = findingAtFile(ctx, this, budgetPath, Math.max(1, routeLine), `Route exceeds its static ${check.label} budget (${observed} > ${limit}).`, "config", check.severity);
        finding.route = route.route;
        findings.push(finding);
      }
    }
    return findings;
  },
};
