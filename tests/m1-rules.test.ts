import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { implementedFamilies, runRules } from "../src/rules/registry.js";
import { FAMILIES, CATALOG_ITEMS } from "../src/catalog/seed.generated.js";

function scan(root: string) {
  const result = detect(root);
  return runRules(FAMILIES, { root: result.root, stack: result.stack, project: result.project.project, sourceFiles: result.project.sourceFiles, routes: result.project.routes, items: CATALOG_ITEMS });
}

describe("D1 static rules", () => {
  it("implements and finds each D1 family scheduled before M4 in the bad Next.js fixture", () => {
    const findings = scan("fixtures/next-prisma-bad");
    const expected = FAMILIES.filter((family) => family.status === "D1" && family.name !== "budgets-and-ci").map((family) => family.name).sort();
    expect(implementedFamilies().sort()).toEqual(expected);
    expect([...new Set(findings.map((finding) => finding.family))].sort()).toEqual(expected);
  });
  it("reports no findings for the good Next.js fixture", () => {
    expect(scan("fixtures/next-prisma-good")).toEqual([]);
  });
});
