import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { runRules } from "../src/rules/registry.js";
import { FAMILIES, CATALOG_ITEMS } from "../src/catalog/seed.generated.js";

function scan(root: string) {
  const result = detect(root);
  return runRules(FAMILIES, { root: result.root, stack: result.stack, project: result.project.project, sourceFiles: result.project.sourceFiles, routes: result.project.routes, items: CATALOG_ITEMS });
}

describe("M1 static rules", () => {
  it("finds n-plus-one and missing-timeout in the bad Next.js fixture", () => {
    const findings = scan("fixtures/next-prisma-bad");
    expect(findings.map((finding) => finding.family).sort()).toEqual(["missing-timeout", "n-plus-one"].sort());
  });
  it("reports no findings for the good Next.js fixture", () => {
    expect(scan("fixtures/next-prisma-good")).toEqual([]);
  });
});
