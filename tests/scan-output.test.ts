import { describe, expect, it } from "vitest";
import type { RouteInventory } from "../src/detect/types.js";
import { getRule } from "../src/rules/registry.js";
import type { Finding } from "../src/rules/types.js";
import { ruleSummary, selectDefaultFindings } from "../src/report/scan-output.js";

const routes: RouteInventory[] = Array.from({ length: 5 }, (_, index) => ({
  route: `/route-${index}`, file: `app/route-${index}.ts`, kind: "api", dbCalls: 0, outboundFetches: 0,
  sequentialAwaits: 0, clientComponents: 0, heavyImports: 0, priority: 5 - index,
}));

function finding(family: string, route: string, index: number): Finding {
  const rule = getRule(family)!;
  return {
    ruleId: family, family, tier: rule.tier, severity: "medium", confidence: rule.confidence,
    evidenceLevel: "static", evidence: { file: `app/${family}-${index}.ts`, line: index + 1, hash: "fixture" },
    route, message: "fixture", whyItHurts: rule.whyItHurts,
  };
}

describe("default scan output", () => {
  it("limits results and rotates across rules and routes", () => {
    const findings = [
      finding("n-plus-one", "/route-0", 0),
      ...Array.from({ length: 5 }, (_, index) => finding("unbounded-query", `/route-${index}`, index)),
      ...Array.from({ length: 6 }, (_, index) => finding("request-no-abort", `/route-${index % 5}`, index)),
      ...Array.from({ length: 8 }, (_, index) => finding("sequential-awaits", `/route-${index % 5}`, index)),
      ...Array.from({ length: 7 }, (_, index) => finding("duplicate-fetch", `/route-${index % 5}`, index)),
      ...["blocking-scripts", "full-library-import", "overuse-use-client", "retry-no-backoff", "unoptimized-images"].flatMap((family) => Array.from({ length: 5 }, (_, index) => finding(family, `/route-${index % 5}`, index))),
    ];
    const selected = selectDefaultFindings(findings, routes);
    const perRule = new Map<string, number>();
    for (const item of selected) perRule.set(item.ruleId, (perRule.get(item.ruleId) ?? 0) + 1);

    expect(selected).toHaveLength(20);
    expect([...perRule.values()].every((count) => count <= 3)).toBe(true);
    expect(new Set(selected.slice(0, 5).map((item) => item.route)).size).toBe(5);
    expect(new Set(selected.slice(0, 5).map((item) => item.ruleId)).size).toBe(5);
    expect(selected[0].ruleId).toBe("n-plus-one");
  });

  it("summarizes findings with confidence and puts high-confidence low-count rules first", () => {
    const findings = [finding("n-plus-one", "/route-0", 0), ...Array.from({ length: 5 }, (_, index) => finding("unbounded-query", `/route-${index}`, index))];
    const summary = ruleSummary(findings).filter((row) => row.count > 0);
    expect(summary.slice(0, 2)).toEqual([
      { rule: "n-plus-one", count: 1, confidence: "high" },
      { rule: "unbounded-query", count: 5, confidence: "high" },
    ]);
  });
});
