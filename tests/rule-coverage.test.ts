import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { disposeProject } from "../src/detect/project.js";
import { renderCoverage } from "../src/report/coverage.js";
import { implementedFamilies, runRules } from "../src/rules/registry.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";

function scan(root: string) {
  const result = detect(root);
  try {
    return runRules(FAMILIES, {
      root: result.root,
      stack: result.stack,
      project: result.project.project,
      sourceFiles: result.project.sourceFiles,
      routes: result.project.routes,
      sourceRoutes: result.project.sourceRoutes,
      items: CATALOG_ITEMS,
    });
  } finally { disposeProject(result.project); }
}

describe("implemented rule fixture coverage", () => {
  it("finds every implemented rule in the bad fixture and none in the good fixture", () => {
    const badFamilies = new Set(scan("fixtures/next-prisma-bad").map((finding) => finding.family));
    const goodFamilies = new Set(scan("fixtures/next-prisma-good").map((finding) => finding.family));
    const rows = implementedFamilies().map((rule) => ({
      rule,
      badFound: badFamilies.has(rule),
      goodClean: !goodFamilies.has(rule),
    }));

    const table = [
      "| Rule | Bad found | Good clean |",
      "| --- | --- | --- |",
      ...rows.map((row) => `| ${row.rule} | ${row.badFound ? "yes" : "no"} | ${row.goodClean ? "yes" : "no"} |`),
    ].join("\n");
    console.log(`\nImplemented rule fixture coverage\n${table}`);

    for (const row of rows) {
      expect(row.badFound, `${row.rule} should trigger in the bad fixture`).toBe(true);
      expect(row.goodClean, `${row.rule} should stay clean in the good fixture`).toBe(true);
    }
  });

  it("reports catalog size and implemented-family counts in scan --coverage", () => {
    const output = renderCoverage(CATALOG_ITEMS, FAMILIES);
    const implemented = FAMILIES.filter((family) => implementedFamilies().includes(family.name));
    const d1 = implemented.filter((family) => family.status === "D1").length;
    const d2 = implemented.filter((family) => family.status === "D2").length;

    expect(output).toContain(`Catalog coverage: ${CATALOG_ITEMS.length} items / ${FAMILIES.length} families`);
    expect(output).toContain(`Implemented detectors: ${implemented.length} families (${d1} D1, ${d2} D2)`);
  });

  it("distinguishes clean, not-applicable and unsupported rule states", () => {
    const result = detect("fixtures/next-prisma-good");
    try {
      const scale = { expectedUsers: null, targetRps: null };
      const clean = renderCoverage(CATALOG_ITEMS, FAMILIES, "unknown", true, true, { stack: result.stack, scale, findings: [] });
      const unsupported = renderCoverage(CATALOG_ITEMS, FAMILIES, "unknown", false, true, { stack: { ...result.stack, supported: false, framework: "unsupported" }, scale, findings: [] });
      expect(clean).toContain("request-no-abort: clean");
      expect(clean).toContain("non-streaming-llm-response: not applicable");
      expect(unsupported).toContain("request-no-abort: unsupported stack");
    } finally { disposeProject(result.project); }
  });

  it("prints the requested bad/good rule matrix for Drizzle", () => {
    const drizzleRules = ["n-plus-one", "unbounded-query", "over-fetching", "missing-fk-index", "offset-pagination-large"];
    const badFamilies = new Set(scan("fixtures/drizzle-bad").map((finding) => finding.family));
    const goodFamilies = new Set(scan("fixtures/drizzle-good").map((finding) => finding.family));
    const rows = drizzleRules.map((rule) => ({ rule, badFound: badFamilies.has(rule), goodClean: !goodFamilies.has(rule) }));
    const table = [
      "| Drizzle rule | Bad found | Good clean |",
      "| --- | --- | --- |",
      ...rows.map((row) => `| ${row.rule} | ${row.badFound ? "yes" : "no"} | ${row.goodClean ? "yes" : "no"} |`),
    ].join("\n");
    console.log(`\nDrizzle rule fixture coverage\n${table}`);
    for (const row of rows) {
      expect(row.badFound, `${row.rule} should trigger in the Drizzle bad fixture`).toBe(true);
      expect(row.goodClean, `${row.rule} should stay clean in the Drizzle good fixture`).toBe(true);
    }
  });

  it("keeps request cancellation, unbounded parallel work, and unbounded lists detectable", () => {
    const findings = scan("fixtures/next-prisma-bad");
    for (const family of ["request-no-abort", "unbounded-promise-all", "unbounded-query"]) {
      expect(findings.some((finding) => finding.family === family), family + " should still trigger in the bad fixture").toBe(true);
    }
  });
});
