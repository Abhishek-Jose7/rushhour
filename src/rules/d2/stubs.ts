import { FAMILIES } from "../../catalog/seed.generated.js";
import type { RuleDefinition } from "../types.js";
import { healthChecksRule } from "./health-checks.js";
import { dockerfileQualityRule } from "./dockerfile-quality.js";

export const implementedD2Rules: RuleDefinition[] = [healthChecksRule, dockerfileQualityRule];
const implementedNames = new Set(implementedD2Rules.map((rule) => rule.family));

export const d2Stubs: RuleDefinition[] = FAMILIES.filter((family) => family.status === "D2" && !implementedNames.has(family.name)).map((family) => ({
  family: family.name,
  tier: family.itemClass === "config" ? 1 : 2,
  planned: true,
  minEvidence: family.itemClass === "config" ? "config" : "static",
  confidence: "low",
  appliesWhen: () => true,
  detect: () => [],
  whyItHurts: family.description,
  fixRecipe: `references/rules/${family.name}.md`,
}));
