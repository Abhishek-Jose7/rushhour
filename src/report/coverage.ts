import type { CatalogItem, Family } from "../catalog/types.js";
import type { AppStack } from "../detect/types.js";
import { getRule, implementedFamilies, plannedFamilies } from "../rules/registry.js";
import type { Finding, ScaleContext } from "../rules/types.js";

export interface RuleCoverageContext {
  stack: AppStack;
  scale: ScaleContext;
  findings: Finding[];
}

function ranges(ids: string[]): string {
  const ordered = [...ids].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return ordered.join(",");
}

export function renderCoverage(items: CatalogItem[], families: Family[], scale: "unknown" | "below" | "above" = "unknown", supported = true, hasBudgets = true, ruleCoverage?: RuleCoverageContext): string {
  const implemented = new Set(implementedFamilies());
  const planned = new Set(plannedFamilies());
  const counts: Record<string, number> = {};
  const classCounts: Record<string, number> = {};
  for (const item of items) {
    counts[item.status] = (counts[item.status] ?? 0) + 1;
    classCounts[item.itemClass] = (classCounts[item.itemClass] ?? 0) + 1;
  }
  const states = new Map<string, string[]>();
  for (const item of items) {
    const family = families.find((entry) => entry.name === item.family)!;
    let state: string;
    if (item.status === "D1") state = !supported ? "UNVERIFIED (unsupported stack)" : item.family === "budgets-and-ci" ? hasBudgets ? "route ratchets tracked separately" : "route ratchets recorded on first report" : implemented.has(item.family) ? "checked statically" : "UNVERIFIED (D1 pending)";
    else if (item.status === "D2") state = planned.has(item.family) ? "UNVERIFIED (planned)" : "checked statically";
    else if (item.itemClass === "scale-gated") state = scale === "above" ? "advisory (scale gate met)" : scale === "below" ? "not yet (below scale gate)" : "not yet (scale target unset)";
    else if (item.itemClass === "measure-only") state = "UNVERIFIED (measure scripts)";
    else if (item.itemClass === "reference" || item.itemClass === "advisory") state = "reference";
    else if (item.itemClass === "manual") state = "MANUAL";
    else if (item.itemClass === "security-pack") state = "separate pack";
    else if (item.itemClass === "not-a-check") state = "not a check";
    else state = family.status === "CAT" ? "reference" : "UNVERIFIED";
    states.set(state, [...(states.get(state) ?? []), item.id]);
  }
  const implementedCatalogFamilies = families.filter((family) => implemented.has(family.name));
  const implementedD1 = implementedCatalogFamilies.filter((family) => family.status === "D1").length;
  const implementedD2 = implementedCatalogFamilies.filter((family) => family.status === "D2").length;
  const lines = [
    `Catalog coverage: ${items.length} items / ${families.length} families`,
    `Stack: ${supported ? "supported" : "unsupported; framework-specific checks are unverified"}`,
    `Implemented detectors: ${implementedCatalogFamilies.length} families (${implementedD1} D1, ${implementedD2} D2)`,
    `Status: ${Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => `${name}=${count}`).join(" ")}`,
    `Class: ${Object.entries(classCounts).sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => `${name}=${count}`).join(" ")}`,
  ];
  if (ruleCoverage) {
    const statuses = implementedFamilies().map((family) => {
      const rule = getRule(family)!;
      let status: string;
      if (!ruleCoverage.stack.supported) status = "unsupported stack";
      else if (family === "budgets-and-ci" && !hasBudgets) status = "not applicable (no budgets configured)";
      else if (!rule.appliesWhen(ruleCoverage.stack, ruleCoverage.scale)) status = "not applicable";
      else {
        const count = ruleCoverage.findings.filter((finding) => finding.family === family).length;
        status = count ? `finding (${count})` : "clean";
      }
      return `  ${family}: ${status}`;
    });
    statuses.push(`budgets-and-ci: ${ruleCoverage.stack.supported ? hasBudgets ? "route ratchets tracked separately" : "route ratchets initialize on first report" : "unsupported stack"}`);
    lines.push(`Implemented rule status (${implementedFamilies().length} detectors plus route budgets):`, ...statuses);
  }
  for (const [state, ids] of [...states.entries()].sort(([a], [b]) => a.localeCompare(b))) lines.push(`${state}: ${ranges(ids)}`);
  return lines.join("\n");
}
