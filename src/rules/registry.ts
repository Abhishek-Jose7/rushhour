import type { Family } from "../catalog/types.js";
import { FAMILIES } from "../catalog/seed.generated.js";
import { nPlusOneRule, missingTimeoutRule } from "./d1/m1.js";
import { m2Rules } from "./d1/m2.js";
import { budgetsAndCiRule } from "./d1/m4.js";
import { d2Stubs, implementedD2Rules } from "./d2/stubs.js";
import type { RuleContext, RuleDefinition, ScaleContext } from "./types.js";
import type { Finding } from "./types.js";

const implemented = new Map<string, RuleDefinition>([
  [nPlusOneRule.family, nPlusOneRule],
  [missingTimeoutRule.family, missingTimeoutRule],
  [budgetsAndCiRule.family, budgetsAndCiRule],
  ...m2Rules.map((rule) => [rule.family, rule] as const),
  ...d2Stubs.map((rule) => [rule.family, rule] as const),
  ...implementedD2Rules.map((rule) => [rule.family, rule] as const),
]);

export function getRule(family: string): RuleDefinition | undefined { return implemented.get(family); }
export function implementedFamilies(): string[] { return [...implemented.values()].filter((rule) => !rule.planned).map((rule) => rule.family).sort(); }
export function implementedD1Families(): string[] { return [...implemented.values()].filter((rule) => !rule.planned && FAMILIES.some((family) => family.name === rule.family && family.status === "D1")).map((rule) => rule.family).sort(); }
export function plannedFamilies(): string[] { return [...implemented.values()].filter((rule) => rule.planned).map((rule) => rule.family).sort(); }

function routeImportance(ctx: RuleContext, finding: Finding): number {
  const exact = ctx.routes.find((route) => route.route === finding.route);
  if (exact) return exact.priority;
  const reachable = ctx.sourceRoutes?.get(finding.evidence.file) ?? [];
  const priorities = reachable.map((routeName) => ctx.routes.find((route) => route.route === routeName)?.priority ?? 1);
  if (priorities.length) return Math.max(...priorities);
  const fromFile = ctx.routes.find((route) => route.file === finding.evidence.file);
  return fromFile?.priority ?? 1;
}

function scaleWeight(scale: ScaleContext): number {
  const ratios = [
    scale.expectedUsers === null ? undefined : scale.expectedUsers / 10000,
    scale.targetRps === null ? undefined : scale.targetRps / 100,
  ].filter((ratio): ratio is number => ratio !== undefined);
  if (!ratios.length) return 1; // Default severity assumes a modest 10k-user / 100-RPS target.
  return Math.max(0.5, Math.min(3, Math.sqrt(Math.max(0.25, ...ratios))));
}

function severityFor(finding: Finding, importance: number, scale: ScaleContext): Finding["severity"] {
  if (finding.confidence !== "high") return "medium";
  const score = 3 * importance * scaleWeight(scale);
  return score >= 24 ? "critical" : score >= 9 ? "high" : "medium";
}

export function runRules(families: Family[], ctx: RuleContext, scale: ScaleContext = { expectedUsers: null, targetRps: null }): Finding[] {
  const findings: Finding[] = [];
  for (const family of families) {
    const rule = implemented.get(family.name);
    if (!rule || rule.planned || !rule.appliesWhen(ctx.stack, scale)) continue;
    findings.push(...rule.detect(ctx));
  }
  const severityWeight = { critical: 3, high: 2, medium: 1 };
  const confidenceWeight = { high: 3, medium: 2, low: 1 };
  for (const item of findings) item.severity = severityFor(item, routeImportance(ctx, item), scale);
  const score = (item: Finding) => severityWeight[item.severity] * confidenceWeight[item.confidence] * routeImportance(ctx, item);
  return findings.sort((a, b) =>
    score(b) - score(a) ||
    routeImportance(ctx, b) - routeImportance(ctx, a) ||
    confidenceWeight[b.confidence] - confidenceWeight[a.confidence] || a.tier - b.tier ||
    a.route.localeCompare(b.route) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line || a.ruleId.localeCompare(b.ruleId));
}
