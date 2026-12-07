import { describe, expect, it } from "vitest";
import type { Finding } from "../src/rules/types.js";
import type { Snapshot, SnapshotDiff } from "../src/state/state.js";
import { renderDashboard } from "../src/report/dashboard.js";

type FindingInput = Partial<Omit<Finding, "evidence">> & { family: string; route: string; file: string; line?: number; hash?: string };

function finding(overrides: FindingInput): Finding {
  const { file, line = 17, hash = "current", ...rest } = overrides;
  return {
    ruleId: rest.family,
    tier: 1,
    severity: "medium",
    confidence: "high",
    evidenceLevel: "static",
    evidence: { file, line, hash },
    message: "A static pattern can increase work.",
    whyItHurts: "The route can use more resources as its data grows.",
    ...rest,
  };
}

const stack: Snapshot["stack"] = { supported: true, framework: "next", orm: "drizzle", database: "postgres", deploy: [], aiSdk: [], dbHostHints: [], hints: [] };

describe("clarity-focused HTML dashboard", () => {
  it("shows one issue breakdown and uses last-run change definitions", () => {
    const fix = finding({ family: "unbounded-query", route: "/api/v1/export/account.json", file: "src/app/api/export/route.ts", severity: "high" });
    const review = finding({ family: "sequential-awaits", route: "/api/jobs", file: "src/app/api/jobs/route.ts", severity: "high", confidence: "medium" });
    const stale = finding({ family: "retry-no-backoff", route: "/api/ai", file: "src/lib/ai/client.ts", hash: "old" });
    const resolved = finding({ family: "duplicate-fetch", route: "/api/profile", file: "src/app/api/profile/route.ts", hash: "unchanged" });
    const legacyBudget = finding({ family: "budgets-and-ci", route: "/api/jobs", file: ".rushhour/budgets.json", severity: "high" });
    const current: Snapshot = {
      stack,
      findings: [fix, review, legacyBudget],
      routes: [
        { route: fix.route, file: "src/app/api/export/route.ts", kind: "api", dbCalls: 2, reachableDbCalls: 7, outboundFetches: 1, sequentialAwaits: 0, clientComponents: 0, heavyImports: 0, priority: 3 },
        { route: review.route, file: "src/app/api/jobs/route.ts", kind: "api", dbCalls: 1, reachableDbCalls: 8, outboundFetches: 1, sequentialAwaits: 2, clientComponents: 0, heavyImports: 0, priority: 2 },
      ],
      fileHashes: { "src/lib/ai/client.ts": "changed", "src/app/api/profile/route.ts": "unchanged" },
      budgetStatuses: [{ route: fix.route, metric: "dbCalls", previous: 1, current: 2, budget: 1, status: "increased" }],
    };
    const previous: Snapshot = { ...current, findings: [fix, review, stale, resolved], budgetStatuses: undefined };
    const diff: SnapshotDiff = { new: [], resolved: [resolved], needsReview: [stale], routeDeltas: [] };
    const html = renderDashboard(current, previous, diff, null, [], undefined, "C:/tools/rushhour.js");

    expect(html).toContain("0 issues worth fixing now, 3 to review. Nothing new since last run.");
    expect(html).toContain("Fix now");
    expect(html).toContain("Resolved");
    expect(html).toContain("Needs review");
    expect(html).toContain("Set your scale target");
    expect(html).toContain("--expected-users 10000 --target-rps 100");
    expect(html).toContain("node &quot;C:/tools/rushhour.js&quot; config --expected-users 10000 --target-rps 100 --root .");
    expect(html).toContain("Budgets");
    expect(html).toContain("increased to 2 (ratchet 1)");
    expect(html).toContain("Changes since last run");
    expect(html).toContain("src/app/api/export/route.ts:17");
    expect(html).not.toContain("/rushhour fix rh-");
    expect(html).not.toContain("budgets-and-ci</strong>");
    expect(html).not.toContain(".rushhour/budgets.json");
    expect(html.slice(html.indexOf("</style>"))).not.toContain("baseline");
    expect(html).toContain("aria-label=\"Report sections\"");
    expect(html).toContain("Severity stays capped at medium until expected users and peak requests per second are set.");

    const configuredHtml = renderDashboard(current, previous, diff, { expectedUsers: 50000, targetRps: 500, scaleNotes: "", scaleGate: { expectedUsers: 10000, targetRps: 100 } }, [], undefined, "C:/tools/rushhour.js");
    expect(configuredHtml).toContain("1 issue worth fixing now, 2 to review. Nothing new since last run.");
    expect(configuredHtml).toContain("src/app/api/export/route.ts:17");
    expect(configuredHtml).toContain("/rushhour fix rh-");
  });

  it("renders route lanes, categorized collapsed review groups, dark mode, and no external assets", () => {
    const items = Array.from({ length: 11 }, (_, index) => finding({ family: index % 2 ? "unbounded-query" : "missing-timeout", route: `/route-${index}`, file: `src/route-${index}.ts`, severity: "medium" }));
    const current: Snapshot = {
      stack,
      findings: items,
      routes: items.map((item) => ({ route: item.route, file: item.evidence.file, kind: "api", dbCalls: 0, reachableDbCalls: 2, outboundFetches: 1, sequentialAwaits: 0, clientComponents: 0, heavyImports: 0, priority: 1 })),
      fileHashes: {},
    };
    const diff: SnapshotDiff = { new: items, resolved: [], needsReview: [], routeDeltas: [] };
    const html = renderDashboard(current, null, diff, { expectedUsers: 5000, targetRps: 20, scaleNotes: "", scaleGate: { expectedUsers: 10000, targetRps: 100 } });

    expect(html).toContain("@media (prefers-color-scheme: dark)");
    expect(html).toContain('id="all-routes"');
    expect(html).toContain("Show all 11 routes");
    expect(html).toContain("Database");
    expect(html).toContain("Requests");
    expect(html).toContain("reachable imported files");
    expect(html).toContain("Calls in reachable imported files:</strong> 2");
    expect(html).not.toMatch(/<link[^>]+href="https?:/i);
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html.match(/Static code and config evidence only; no runtime timings were measured\./g)).toHaveLength(1);
  });
});
