import type { Family } from "../catalog/types.js";
import { nPlusOneRule, missingTimeoutRule } from "./d1/m1.js";
import { m2Rules } from "./d1/m2.js";
import type { RuleContext, RuleDefinition } from "./types.js";
import type { Finding } from "./types.js";

const implemented = new Map<string, RuleDefinition>([
  [nPlusOneRule.family, nPlusOneRule],
  [missingTimeoutRule.family, missingTimeoutRule],
  ...m2Rules.map((rule) => [rule.family, rule] as const),
]);

export function getRule(family: string): RuleDefinition | undefined { return implemented.get(family); }
export function implementedFamilies(): string[] { return [...implemented.keys()].sort(); }

export function runRules(families: Family[], ctx: RuleContext): Finding[] {
  const findings: Finding[] = [];
  for (const family of families) {
    const rule = implemented.get(family.name);
    if (!rule || !rule.appliesWhen(ctx.stack)) continue;
    findings.push(...rule.detect(ctx));
  }
  return findings.sort((a, b) => a.route.localeCompare(b.route) || b.severity.localeCompare(a.severity) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line || a.ruleId.localeCompare(b.ruleId));
}
