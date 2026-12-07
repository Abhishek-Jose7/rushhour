import { describe, expect, it } from "vitest";
import { join, resolve } from "node:path";
import { Project } from "ts-morph";
import type { Finding } from "../src/rules/types.js";
import { findingId } from "../src/report/finding-id.js";
import { attachFindingIdentity } from "../src/report/finding-identity.js";
import { groupFindingsIntoIssues } from "../src/report/issues.js";

function finding(line: number, family = "over-fetching"): Finding {
  return {
    ruleId: family, family, tier: 1, severity: "medium", confidence: "high", evidenceLevel: "static",
    evidence: { file: "src/app/api/export/route.ts", line, hash: "same" }, route: "/api/v1/export/account.json",
    message: "Reads a related set.", whyItHurts: "Can do extra work.",
    identity: { enclosingFunction: "GET", normalizedCodeHash: "stable-code" },
  };
}

describe("grouped issues and stable identity", () => {
  it("groups locations by rule, friendly place, and source file", () => {
    const issues = groupFindingsIntoIssues([finding(2), finding(8), finding(20), finding(4, "unbounded-query")]);
    expect(issues).toHaveLength(2);
    expect(issues.find((issue) => issue.family === "over-fetching")?.locations).toHaveLength(3);
    expect(issues.find((issue) => issue.family === "over-fetching")?.place).toBe("Account export");
  });

  it("keeps identity when only the line moves and changes it when the normalized code changes", () => {
    expect(findingId(finding(2))).toBe(findingId(finding(80)));
    expect(findingId(finding(2))).not.toBe(findingId({
      ...finding(2),
      identity: { enclosingFunction: "GET", normalizedCodeHash: "changed-code" },
    }));
  });

  it("builds the stable identity from the containing function and source statement", () => {
    const root = resolve("identity-fixture");
    const project = new Project({ useInMemoryFileSystem: true, skipAddingFilesFromTsConfig: true });
    const newline = String.fromCharCode(10);
    const source = ["export function GET() {", "  const data = fetchData();", "  return data;", "}"].join(newline);
    const movedSource = "// added comment" + newline + source;
    const file1 = project.createSourceFile(join(root, "one.ts"), source);
    const file2 = project.createSourceFile(join(root, "two.ts"), movedSource);
    const input = (line: number, file: string): Finding => ({
      ...finding(line),
      evidence: { file, line, hash: "source" },
    });
    const first = attachFindingIdentity([input(2, "one.ts")], [file1], root)[0]!;
    const moved = attachFindingIdentity([input(3, "two.ts")], [file2], root)[0]!;
    expect(first.identity?.enclosingFunction).toBe("GET");
    expect(findingId(first)).toBe(findingId(moved));

    const changed = project.createSourceFile(join(root, "three.ts"), source.replace("fetchData()", "fetchData(true)"));
    const edited = attachFindingIdentity([input(2, "three.ts")], [changed], root)[0]!;
    expect(findingId(edited)).not.toBe(findingId(first));
    project.getSourceFiles().forEach((sourceFile) => project.removeSourceFile(sourceFile));
  });
});
