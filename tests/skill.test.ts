import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { implementedFamilies } from "../src/rules/registry.js";

describe("installable skill", () => {
  it("keeps the portable entrypoint short and supplies a recipe for each implemented family", () => {
    const skill = readFileSync("skills/rushhour/SKILL.md", "utf8");
    expect(skill.split(/\r?\n/).length).toBeLessThanOrEqual(175);
    for (const family of implementedFamilies()) expect(existsSync(`skills/rushhour/references/rules/${family}.md`), family).toBe(true);
  });
});
