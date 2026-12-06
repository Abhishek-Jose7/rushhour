import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCatalogSeed } from "../src/catalog/parse-seed.js";
import { CATALOG_ITEMS, FAMILIES } from "../src/catalog/seed.generated.js";

describe("catalog seed", () => {
  it("contains each of the 301 numbered items exactly once and maps every family", () => {
    const parsed = parseCatalogSeed(readFileSync(resolve("docs/catalog-seed.md"), "utf8"));
    expect(parsed.items).toHaveLength(301);
    expect(parsed.families).toHaveLength(122);
    expect(new Set(parsed.items.map((item) => item.id)).size).toBe(301);
    expect(CATALOG_ITEMS).toHaveLength(301);
    expect(FAMILIES).toHaveLength(122);
    expect(new Set(CATALOG_ITEMS.map((item) => item.id)).size).toBe(301);
    expect(CATALOG_ITEMS.every((item) => FAMILIES.some((family) => family.name === item.family))).toBe(true);
  });
});
