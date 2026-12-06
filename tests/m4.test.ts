import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { detect } from "../src/detect/index.js";
import { routeFromFile } from "../src/detect/routes.js";
import { diffSnapshots, renderReport, scaleState } from "../src/report/render.js";
import type { Finding } from "../src/rules/types.js";
import type { Snapshot, ToolConfig } from "../src/state/state.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";

describe("M4 route budgets and rechecks", () => {
  it("normalizes App Router groups and dynamic segments to URL routes", () => {
    expect(routeFromFile(resolve("fixtures/next-prisma-bad/app/(store)/products/[slug]/page.tsx"), resolve("fixtures/next-prisma-bad"))).toEqual({ route: "/products/:param", kind: "page" });
  });

  it("builds a route map with route-work counts from the bad fixture", () => {
    const result = detect("fixtures/next-prisma-bad");
    const route = result.project.routes.find((entry) => entry.route === "/api/users");
    expect(route).toBeDefined();
    expect(route!.dbCalls).toBeGreaterThan(3);
    expect(route!.outboundFetches).toBeGreaterThan(0);
    expect(route!.sequentialAwaits).toBeGreaterThan(0);
    expect(result.project.routes.some((entry) => entry.kind === "action" && entry.route === "action:app/actions")).toBe(true);
    expect(result.project.routes.find((entry) => entry.route === "/api/chat")?.sequentialAwaits).toBe(1);
    expect(result.stack.dbHostHints.some((hint) => hint.includes("values are not read"))).toBe(true);
  });

  it("marks changed evidence stale and records route deltas", () => {
    const finding: Finding = {
      ruleId: "missing-timeout", family: "missing-timeout", tier: 1, severity: "high", confidence: "high",
      evidenceLevel: "static", evidence: { file: "app/api/users/route.ts", line: 4, hash: "old" },
      route: "/api/users", message: "Outbound call has no timeout.", whyItHurts: "A stalled request can hold capacity.",
    };
    const previous: Snapshot = {
      stack: { supported: true, framework: "next", orm: "prisma", database: "postgres", deploy: [], aiSdk: [], dbHostHints: [], hints: [] },
      findings: [finding], fileHashes: { "app/api/users/route.ts": "old" },
      routes: [{ route: "/api/users", file: "app/api/users/route.ts", kind: "api", dbCalls: 4, outboundFetches: 2, sequentialAwaits: 3, clientComponents: 0, heavyImports: 0, priority: 10 }],
    };
    const current: Snapshot = {
      ...previous,
      findings: [{ ...finding, evidence: { ...finding.evidence, hash: "new" } }],
      fileHashes: { "app/api/users/route.ts": "new" },
      routes: [{ ...previous.routes[0], dbCalls: 2, sequentialAwaits: 0, priority: 5 }],
    };
    const diff = diffSnapshots(previous, current);
    expect(diff.stale).toHaveLength(1);
    expect(diff.regressions).toHaveLength(0);
    expect(diff.routeDeltas).toEqual(expect.arrayContaining([
      { route: "/api/users", metric: "dbCalls", before: 4, after: 2 },
      { route: "/api/users", metric: "sequentialAwaits", before: 3, after: 0 },
    ]));
    const report = renderReport(current, FAMILIES, CATALOG_ITEMS, diff, "unknown");
    for (const heading of ["## Fixed", "## Open", "## Stale", "## Not yet", "## Unverified", "## Waived", "## Coverage"]) expect(report).toContain(heading);
    expect(report).toContain("sequentialAwaits: 3 → 0");
  });

  it("keeps scale-gated advice inactive below or without a scale target", () => {
    const config: ToolConfig = { expectedUsers: null, targetRps: null, scaleNotes: "", scaleGate: { expectedUsers: 10000, targetRps: 100 } };
    expect(scaleState(null)).toBe("unknown");
    expect(scaleState(config)).toBe("unknown");
    expect(scaleState({ ...config, expectedUsers: 5000, targetRps: 20 })).toBe("below");
    expect(scaleState({ ...config, expectedUsers: 5000, targetRps: 100 })).toBe("above");
  });
});
