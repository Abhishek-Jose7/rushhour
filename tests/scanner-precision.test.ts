import { describe, expect, it } from "vitest";
import { detect } from "../src/detect/index.js";
import { disposeProject } from "../src/detect/project.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";
import { runRules } from "../src/rules/registry.js";
import type { ScaleContext } from "../src/rules/types.js";

function scanBadFixture(scale: ScaleContext = { expectedUsers: null, targetRps: null }) {
  const result = detect("fixtures/next-prisma-bad");
  try {
    return runRules(FAMILIES, {
      root: result.root,
      stack: result.stack,
      project: result.project.project,
      sourceFiles: result.project.sourceFiles,
      routes: result.project.routes,
      sourceRoutes: result.project.sourceRoutes,
      items: CATALOG_ITEMS,
    }, scale);
  } finally { disposeProject(result.project); }
}

describe("finding precision", () => {
  it("only flags unbounded or known-large client lists", () => {
    expect(scanBadFixture().some((finding) => finding.family === "unvirtualized-long-list" && finding.evidence.file === "app/page.tsx")).toBe(true);
  });

  it("groups missing-timeout findings by client within a file", () => {
    const findings = scanBadFixture().filter((finding) => finding.family === "missing-timeout" && finding.evidence.file === "app/api/users/route.ts");
    expect(findings).toHaveLength(1);
    expect(findings[0].message).toContain("4 fetch calls");
    const sdkCalls = scanBadFixture().filter((finding) => finding.family === "missing-timeout" && finding.evidence.file === "app/api/chat/route.ts");
    expect(sdkCalls).toHaveLength(1);
    expect(sdkCalls[0].message).toContain("2 calls through client");
  });

  it("skips export queries and sequential awaits with data dependencies or ordered writes", () => {
    const findings = scanBadFixture();
    expect(findings.some((finding) => finding.family === "unbounded-query" && finding.evidence.file === "app/api/export/data/route.ts")).toBe(false);
    expect(findings.some((finding) => finding.family === "sequential-awaits" && finding.evidence.file === "app/api/dependencies/route.ts")).toBe(false);
  });

  it("attributes shared-module findings to importing routes", () => {
    const findings = scanBadFixture().filter((item) => item.family === "overuse-use-client");
    const finding = findings.find((item) => item.evidence.file === "app/StaticInfo.tsx");
    expect(finding?.route).toContain("reachable from 2 routes");
    expect(findings.some((item) => item.evidence.file === "app/page.tsx")).toBe(false);
  });

  it("derives severity from confidence, route importance and configured scale", () => {
    const noScale = scanBadFixture();
    const modest = noScale.find((finding) => finding.family === "unbounded-query" && finding.evidence.file === "app/api/users/route.ts");
    const large = scanBadFixture({ expectedUsers: 100000, targetRps: 1000 }).find((finding) => finding.family === "unbounded-query" && finding.evidence.file === "app/api/users/route.ts");
    const mediumConfidence = scanBadFixture({ expectedUsers: 100000, targetRps: 1000 }).filter((finding) => finding.confidence === "medium");
    const scaleCapped = (finding: ReturnType<typeof scanBadFixture>[number]) => finding.severity === "medium"
      || finding.family === "over-fetching" && /export|download/i.test(finding.route) && finding.severity === "info";
    expect(modest?.severity).toBe("medium");
    expect(noScale.every(scaleCapped)).toBe(true);
    expect(scanBadFixture({ expectedUsers: null, targetRps: 100 }).every(scaleCapped)).toBe(true);
    expect(large?.severity).toBe("high");
    expect(mediumConfidence.every((finding) => finding.severity === "medium"
      || finding.family === "over-fetching" && /export|download/i.test(finding.route) && finding.severity === "info")).toBe(true);
  });

  it("marks excess data reads on export routes as informational", () => {
    const findings = scanBadFixture({ expectedUsers: 100000, targetRps: 1000 })
      .filter((finding) => finding.family === "over-fetching" && /export|download/i.test(finding.route));
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.every((finding) => finding.severity === "info")).toBe(true);
  });
});
