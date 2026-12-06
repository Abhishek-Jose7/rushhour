import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { renderCoverage } from "../src/report/coverage.js";
import { implementedFamilies, runRules } from "../src/rules/registry.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";

function scan(root: string) {
  const result = detect(root);
  return runRules(FAMILIES, {
    root: result.root,
    stack: result.stack,
    project: result.project.project,
    sourceFiles: result.project.sourceFiles,
    routes: result.project.routes,
    items: CATALOG_ITEMS,
  });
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
});
