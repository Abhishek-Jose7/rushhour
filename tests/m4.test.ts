import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { detect } from "../src/detect/index.js";
import { disposeProject } from "../src/detect/project.js";
import { routeFromFile } from "../src/detect/routes.js";
import { diffSnapshots, renderReport, scaleState } from "../src/report/render.js";
import { ratchetBudgets } from "../src/state/budgets.js";
import type { Finding } from "../src/rules/types.js";
import type { Snapshot, ToolConfig } from "../src/state/state.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";
import { runRules } from "../src/rules/registry.js";

describe("M4 route budgets and rechecks", () => {
  it("normalizes App Router groups and dynamic segments to URL routes", () => {
    expect(routeFromFile(resolve("fixtures/next-prisma-bad/app/(store)/products/[slug]/page.tsx"), resolve("fixtures/next-prisma-bad"))).toEqual({ route: "/products/:param", kind: "page" });
  });

  it("builds route-work counts from calls on the handler path and labels import reachability separately", () => {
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

  it("does not count unrelated DB calls elsewhere in an imported module as handler work", () => {
    const result = detect("fixtures/route-call-path");
    try {
      const route = result.project.routes.find((entry) => entry.route === "/api/users");
      expect(route?.dbCalls).toBe(1);
      expect(route?.reachableDbCalls).toBe(3);
    } finally { disposeProject(result.project); }
  });

  it("follows route calls through service, repository class, and object methods", () => {
    const result = detect("fixtures/drizzle-repository-bad");
    try {
      const route = result.project.routes.find((entry) => entry.route === "/api/users");
      expect(route?.dbCalls).toBe(4);
      expect(route?.dbCalls).toBeGreaterThan(0);
      expect(route?.reachableDbCalls).toBeGreaterThanOrEqual(route!.dbCalls);
      const findings = runRules(FAMILIES, {
        root: result.root,
        stack: result.stack,
        project: result.project.project,
        sourceFiles: result.project.sourceFiles,
        routes: result.project.routes,
        sourceRoutes: result.project.sourceRoutes,
        items: CATALOG_ITEMS,
      });
      expect(findings.some((finding) => finding.family === "n-plus-one" && finding.route === "/api/users" && finding.evidence.file.endsWith("user-service.ts"))).toBe(true);
      expect(findings.some((finding) => finding.family === "sequential-awaits" && finding.route === "/api/users" && finding.evidence.file.endsWith("user-service.ts"))).toBe(true);
    } finally { disposeProject(result.project); }
  });

  it("classifies disappeared findings once as resolved, needs review, or new and records route deltas", () => {
    const finding: Finding = {
      ruleId: "missing-timeout", family: "missing-timeout", tier: 1, severity: "high", confidence: "high",
      evidenceLevel: "static", evidence: { file: "app/api/users/route.ts", line: 4, hash: "old" },
      route: "/api/users", message: "Outbound call has no timeout.", whyItHurts: "A stalled request can hold capacity.",
    };
    const previous: Snapshot = {
      stack: { supported: true, framework: "next", orm: "prisma", database: "postgres", deploy: [], aiSdk: [], dbHostHints: [], hints: [] },
      findings: [finding], fileHashes: { "app/api/users/route.ts": "old" },
      routes: [{ route: "/api/users", file: "app/api/users/route.ts", kind: "api", dbCalls: 4, reachableDbCalls: 4, outboundFetches: 2, sequentialAwaits: 3, clientComponents: 0, heavyImports: 0, priority: 10 }],
    };
    const current: Snapshot = {
      ...previous,
      findings: [],
      fileHashes: { "app/api/users/route.ts": "new" },
      routes: [{ ...previous.routes[0], dbCalls: 2, sequentialAwaits: 0, priority: 5 }],
    };
    const diff = diffSnapshots(previous, current);
    expect(diff.needsReview).toHaveLength(1);
    expect(diff.resolved).toHaveLength(0);
    expect(diff.new).toHaveLength(0);
    expect(diff.routeDeltas).toEqual(expect.arrayContaining([
      { route: "/api/users", metric: "dbCalls", before: 4, after: 2 },
      { route: "/api/users", metric: "sequentialAwaits", before: 3, after: 0 },
    ]));
    const report = renderReport(current, FAMILIES, CATALOG_ITEMS, diff, "unknown");
    for (const heading of ["## Resolved", "## Open", "## Needs review", "## New since last run", "## Route budgets", "## Not yet", "## Unverified", "## Waived", "## Coverage"]) expect(report).toContain(heading);
    expect(report).toContain("sequentialAwaits: 3 → 0");

    const unchangedSource = diffSnapshots(previous, { ...current, findings: [], fileHashes: previous.fileHashes });
    expect(unchangedSource.resolved).toHaveLength(1);
    expect(unchangedSource.needsReview).toHaveLength(0);

    const added = diffSnapshots(previous, { ...current, findings: [{ ...finding, ruleId: "n-plus-one", family: "n-plus-one", evidence: { ...finding.evidence, file: "app/api/new.ts", hash: "new" } }], fileHashes: { ...current.fileHashes, "app/api/new.ts": "new" } });
    expect(added.new).toHaveLength(1);
    expect(added.resolved).toHaveLength(0);
  });

  it("ignores legacy budget findings when comparing a saved snapshot", () => {
    const legacyBudget: Finding = {
      ruleId: "budgets-and-ci", family: "budgets-and-ci", tier: 1, severity: "high", confidence: "high",
      evidenceLevel: "config", evidence: { file: ".rushhour/budgets.json", line: 1, hash: "old" },
      route: "/api/users", message: "Route exceeds old default budget.", whyItHurts: "Old fixed thresholds are not findings.",
    };
    const old: Snapshot = { stack: { supported: true, framework: "next", orm: "drizzle", database: "postgres", deploy: [], aiSdk: [], dbHostHints: [], hints: [] }, findings: [legacyBudget], routes: [], fileHashes: {} };
    const current: Snapshot = { ...old, findings: [], fileHashes: {} };
    const diff = diffSnapshots(old, current);
    expect(diff.resolved).toHaveLength(0);
    expect(diff.needsReview).toHaveLength(0);
    expect(diff.new).toHaveLength(0);
  });

  it("learns route budgets on first run, flags increases, and tightens on improvements", () => {
    const route = { route: "/api/users", file: "app/api/users/route.ts", kind: "api" as const, dbCalls: 2, reachableDbCalls: 8, outboundFetches: 1, sequentialAwaits: 1, clientComponents: 0, heavyImports: 0, priority: 2 };
    const first = ratchetBudgets({ defaults: { maxDbCalls: 5 }, routes: {} }, [route]);
    expect(first.config.routes["/api/users"].dbCalls).toBe(2);
    expect(first.statuses.filter((item) => item.status === "recorded")).toHaveLength(5);
    expect(first.config.routes["/api/users"]).not.toHaveProperty("reachableDbCalls");

    const increased = ratchetBudgets(first.config, [{ ...route, dbCalls: 3 }]);
    expect(increased.statuses.find((item) => item.metric === "dbCalls")?.status).toBe("increased");
    expect(increased.config.routes["/api/users"].dbCalls).toBe(2);

    const improved = ratchetBudgets(first.config, [{ ...route, dbCalls: 1 }]);
    expect(improved.statuses.find((item) => item.metric === "dbCalls")?.status).toBe("improved");
    expect(improved.config.routes["/api/users"].dbCalls).toBe(1);
  });

  it("keeps scale-gated advice inactive below or without a scale target", () => {
    const config: ToolConfig = { expectedUsers: null, targetRps: null, scaleNotes: "", scaleGate: { expectedUsers: 10000, targetRps: 100 } };
    expect(scaleState(null)).toBe("unknown");
    expect(scaleState(config)).toBe("unknown");
    expect(scaleState({ ...config, expectedUsers: 5000, targetRps: 20 })).toBe("below");
    expect(scaleState({ ...config, expectedUsers: 5000, targetRps: 100 })).toBe("above");
  });
});
