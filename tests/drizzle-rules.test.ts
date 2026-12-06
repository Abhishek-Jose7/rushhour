import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { disposeProject } from "../src/detect/project.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";
import { runRules } from "../src/rules/registry.js";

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

describe("Drizzle static rules", () => {
  const drizzleFamilies = ["n-plus-one", "unbounded-query", "over-fetching", "missing-fk-index", "offset-pagination-large"];

  it("detects the five supported query patterns in the bad fixture", () => {
    const findings = scan("fixtures/drizzle-bad");
    for (const family of drizzleFamilies) expect(findings.some((finding) => finding.family === family), `${family} should be found`).toBe(true);
  });

  it("stays clean for the bounded, projected and indexed Drizzle fixture", () => {
    const findings = scan("fixtures/drizzle-good");
    expect(findings.filter((finding) => drizzleFamilies.includes(finding.family))).toEqual([]);
  });

  it("downgrades owner-scoped unbounded queries", () => {
    const finding = scan("fixtures/drizzle-bad").find((item) => item.family === "unbounded-query" && /owner-scoped/i.test(item.message));
    expect(finding?.confidence).toBe("medium");
    expect(finding?.severity).toBe("medium");
  });
});
