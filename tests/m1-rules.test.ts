import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { disposeProject } from "../src/detect/project.js";
import { implementedD1Families, runRules } from "../src/rules/registry.js";
import { FAMILIES, CATALOG_ITEMS } from "../src/catalog/seed.generated.js";

function scan(root: string) {
  const result = detect(root);
  try { return runRules(FAMILIES, { root: result.root, stack: result.stack, project: result.project.project, sourceFiles: result.project.sourceFiles, routes: result.project.routes, sourceRoutes: result.project.sourceRoutes, items: CATALOG_ITEMS }); }
  finally { disposeProject(result.project); }
}

describe("D1 static rules", () => {
  it("implements and finds each D1 family in the bad Next.js fixture", () => {
    const findings = scan("fixtures/next-prisma-bad");
    // Route budgets are ratchets, not static findings or D1 detectors.
    const expected = FAMILIES.filter((family) => family.status === "D1" && family.name !== "budgets-and-ci").map((family) => family.name).sort();
    expect(implementedD1Families()).toEqual(expected);
    const foundD1 = findings.filter((finding) => FAMILIES.some((family) => family.name === finding.family && family.status === "D1"));
    expect([...new Set(foundD1.map((finding) => finding.family))].sort()).toEqual(expected);
  });
  it("reports no findings for the good Next.js fixture", () => {
    expect(scan("fixtures/next-prisma-good")).toEqual([]);
  });
});
