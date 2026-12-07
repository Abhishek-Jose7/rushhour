import { describe, expect, it } from "vitest";
import type { Finding } from "../src/rules/types.js";
import type { Snapshot, SnapshotDiff } from "../src/state/state.js";
import { renderDashboard } from "../src/report/dashboard.js";

type Input = Partial<Omit<Finding, "evidence">> & { family: string; route: string; file: string; line?: number; hash?: string };

function finding(input: Input): Finding {
  const { file, line = 1, hash = "same", ...rest } = input;
  return {
    ruleId: rest.family, tier: 1, severity: "medium", confidence: "high", evidenceLevel: "static",
    evidence: { file, line, hash }, message: "A source pattern may add work.",
    whyItHurts: "The app can take longer to respond.", ...rest,
  };
}

const stack: Snapshot["stack"] = { supported: true, framework: "next", orm: "drizzle", database: "postgres", deploy: [], aiSdk: [], dbHostHints: [], hints: [] };
const route = (path: string) => ({ route: path, file: "src/app/route.ts", kind: "api" as const, dbCalls: 1, reachableDbCalls: 5, outboundFetches: 1, sequentialAwaits: 1, clientComponents: 0, heavyImports: 0, priority: 3 });

describe("plain-language dashboard", () => {
  it("groups locations, compares runs, and keeps technical names inside collapsed details", () => {
    const exportFindings = Array.from({ length: 24 }, (_, index) => finding({
      family: "over-fetching", route: "/api/v1/export/account.json", file: "src/app/api/export/route.ts", line: index + 1,
    }));
    const currentFindings = [
      ...exportFindings,
      finding({ family: "sequential-awaits", route: "/api/jobs", file: "src/app/api/jobs/route.ts" }),
      finding({ family: "unbounded-query", route: "/api/v1/export/account.json", file: "src/app/api/export/route.ts" }),
      finding({ family: "retry-no-backoff", route: "/api/upstream", file: "src/app/api/upstream/route.ts" }),
      finding({ family: "overuse-use-client", route: "/resumes", file: "src/app/resumes/page.tsx" }),
      finding({ family: "request-no-abort", route: "/resumes/print", file: "src/app/resumes/print/page.tsx" }),
      finding({ family: "missing-timeout", route: "/api/jobs/import", file: "src/app/api/jobs/import/route.ts" }),
      finding({ family: "duplicate-fetch", route: "/api/search", file: "src/app/api/search/route.ts" }),
      finding({ family: "budgets-and-ci", route: "/api/jobs", file: ".rushhour/budgets.json", severity: "high" }),
    ];
    const oldOnly = finding({ family: "stale-response-race", route: "/api/profile", file: "src/app/api/profile/route.ts" });
    const previous: Snapshot = {
      stack, findings: [...exportFindings.slice(0, 23), oldOnly],
      routes: [route("/api/v1/export/account.json")], fileHashes: {},
      lastDiff: { new: [oldOnly], resolved: [], needsReview: [], routeDeltas: [] },
    };
    const current: Snapshot = {
      stack, findings: currentFindings, routes: [route("/api/v1/export/account.json")], fileHashes: {},
      budgetStatuses: [
        { route: "/api/jobs", metric: "dbCalls", previous: 0, current: 0, budget: 0, status: "within" },
        { route: "/api/jobs", metric: "outboundFetches", previous: null, current: 2, budget: 2, status: "recorded" },
      ],
    };
    const diff: SnapshotDiff = { new: [currentFindings[30]!], resolved: [oldOnly], needsReview: [currentFindings[24]!], routeDeltas: [] };
    const html = renderDashboard(current, previous, diff, null, [], current.budgetStatuses, "", {
      "/api/v1/export/account.json": "Download my data",
    });

    expect(html).toContain("<h1>Okay for now</h1>");
    expect(html).toContain("Before and now");
    expect(html).toContain("Last check");
    expect(html).toContain(">Now<");
    expect(html).toContain("What got better");
    expect(html).toContain("What got worse");
    expect(html).toContain("Download my data: Loads more information than needed");
    expect(html).toContain("24 database requests");
    expect(html).toContain("How sure we are: Very sure");
    expect(html).toContain("How to fix:");
    expect(html).toContain("Start with these first");
    expect(html).toContain("1 new · 1 fixed · 1 need another look");
    expect(html).toContain("3 more issues hidden");
    expect(html).toContain("Show by reason");
    expect(html).toContain("Saved limits");
    expect(html).toContain("starting point: 2");
    expect(html).not.toContain("0 of 0");
    expect(html).not.toContain("budgets-and-ci");
    expect(html).not.toContain(".rushhour/budgets.json");
    expect(html).not.toMatch(/<link[^>]+href="https?:/i);
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).toContain("@media(prefers-color-scheme:dark)");
    expect(html.match(/This check reads your code; it does not measure live speed\./g)).toHaveLength(1);
    const visible = html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<details class="technical">[\s\S]*?<\/details>/g, "");
    expect(visible).not.toMatch(/\b(?:N\+1|await|ORM|query|payload|hydration|client component|RPS|p95|baseline|stale|static analysis|severity|confidence|file paths|route paths)\b/i);
  });

  it("shows only Now on the first run and lists no more than five issues up front", () => {
    const findings = Array.from({ length: 8 }, (_, index) => finding({
      family: index % 2 ? "sequential-awaits" : "missing-timeout",
      route: "/api/jobs/" + index,
      file: "src/app/api/jobs/" + index + "/route.ts",
    }));
    const current: Snapshot = { stack, findings, routes: findings.map((item) => route(item.route)), fileHashes: {} };
    const diff: SnapshotDiff = { new: [], resolved: [], needsReview: [], routeDeltas: [] };
    const html = renderDashboard(current, null, diff, { expectedUsers: 10000, targetRps: 100, scaleNotes: "", scaleGate: { expectedUsers: 10000, targetRps: 100 } });

    expect(html).toContain("<h2>Now</h2>");
    expect(html).toContain("Run again after fixing something to see what changed.");
    expect(html).not.toContain("Last check");
    expect((html.match(/class="issue-card prominent"/g) ?? []).length).toBe(5);
    expect(html).toContain("3 more issues hidden");
    expect(html).not.toContain("Changes since your last check");
  });
});
