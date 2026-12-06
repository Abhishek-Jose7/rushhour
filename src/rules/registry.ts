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

export function runRules(families: Family[], ctx: RuleContext, scale: ScaleContext = { expectedUsers: null, targetRps: null }): Finding[] {
  const findings: Finding[] = [];
  for (const family of families) {
    const rule = implemented.get(family.name);
    if (!rule || rule.planned || !rule.appliesWhen(ctx.stack, scale)) continue;
    findings.push(...rule.detect(ctx));
  }
  const routePriority = new Map(ctx.routes.map((route) => [route.route, route.priority]));
  const severity = { critical: 3, high: 2, medium: 1 };
  const confidence = { high: 3, medium: 2, low: 1 };
  const risk = (finding: Finding) => severity[finding.severity] * confidence[finding.confidence];
  const routeRisk = new Map<string, number>();
  for (const item of findings) routeRisk.set(item.route, Math.max(routeRisk.get(item.route) ?? 0, risk(item) * (routePriority.get(item.route) ?? 1)));
  return findings.sort((a, b) =>
    (routeRisk.get(b.route) ?? 0) - (routeRisk.get(a.route) ?? 0) ||
    (routePriority.get(b.route) ?? 0) - (routePriority.get(a.route) ?? 0) ||
    risk(b) - risk(a) || a.tier - b.tier ||
    a.route.localeCompare(b.route) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line || a.ruleId.localeCompare(b.ruleId));
}
