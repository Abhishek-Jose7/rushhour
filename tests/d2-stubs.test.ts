import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";
import { getRule, implementedFamilies, plannedFamilies, runRules } from "../src/rules/registry.js";
import { detect } from "../src/detect/index.js";
import { disposeProject } from "../src/detect/project.js";

describe("D2 catalog placeholders", () => {
  it("registers every D2 family as an UNVERIFIED planned stub with a recipe", () => {
    const allD2 = FAMILIES.filter((family) => family.status === "D2").map((family) => family.name).sort();
    expect(allD2).toHaveLength(73);
    const expected = allD2.filter((family) => !["dockerfile-quality", "health-checks"].includes(family));
    expect(plannedFamilies()).toEqual(expected);
    expect(implementedFamilies().filter((family) => allD2.includes(family))).toEqual(["dockerfile-quality", "health-checks"]);
    for (const family of expected) {
      const rule = getRule(family);
      expect(rule?.planned, family).toBe(true);
      expect(rule?.confidence, family).toBe("low");
      expect(rule?.detect({} as never), family).toEqual([]);
      const recipePath = `skills/rushhour/references/rules/${family}.md`;
      expect(existsSync(recipePath), family).toBe(true);
      expect(readFileSync(recipePath, "utf8"), family).toContain("UNVERIFIED");
    }
  });

  it("detects the two high-confidence D2 config patterns while leaving the clean fixture clear", () => {
    const bad = detect("fixtures/next-prisma-bad");
    const findings = runRules(FAMILIES, { root: bad.root, stack: bad.stack, project: bad.project.project, sourceFiles: bad.project.sourceFiles, routes: bad.project.routes, sourceRoutes: bad.project.sourceRoutes, items: CATALOG_ITEMS });
    expect(findings.some((finding) => finding.family === "health-checks")).toBe(true);
    expect(findings.some((finding) => finding.family === "dockerfile-quality")).toBe(true);
    const good = detect("fixtures/next-prisma-good");
    expect(runRules(FAMILIES, { root: good.root, stack: good.stack, project: good.project.project, sourceFiles: good.project.sourceFiles, routes: good.project.routes, sourceRoutes: good.project.sourceRoutes, items: CATALOG_ITEMS }).filter((finding) => ["health-checks", "dockerfile-quality"].includes(finding.family))).toEqual([]);
    disposeProject(bad.project);
    disposeProject(good.project);
  });
});
