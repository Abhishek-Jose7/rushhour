import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repositoryRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const cliPath = resolve(repositoryRoot, "skills/rushhour/scripts/dist/rushhour.js");

describe("standalone CLI entry point", () => {
  it("shows npx usage without scanning or writing project state", () => {
    const result = spawnSync(process.execPath, [cliPath, "--help"], {
      cwd: repositoryRoot,
      encoding: "utf8",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("npx rushhour [scan] [options]");
    expect(result.stdout).toContain("--root <path>");
    expect(result.stdout).toContain("report --open");
    expect(result.stderr).toBe("");
  });
});
