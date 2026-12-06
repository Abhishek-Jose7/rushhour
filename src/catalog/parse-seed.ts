import type { CatalogClass, CatalogItem, CatalogStatus, Family } from "./types.js";

const familyLine = /^\| `([^`]+)` \| (D1|D2|CAT) \| ([^|]+) \| ([^|]+) \| (.+) \|$/;
const itemLine = /^\| ([CAB]\d{2,3}) \| (.+?) \| `([^`]+)` \|$/;

export function parseCatalogSeed(seed: string): { families: Family[]; items: CatalogItem[] } {
  const familyByName = new Map<string, Family>();
  const itemRows: Array<{ id: string; title: string; family: string }> = [];
  for (const line of seed.split(/\r?\n/)) {
    const familyMatch = line.match(familyLine);
    if (familyMatch) {
      const [, name, status, itemClass, itemIds, description] = familyMatch;
      if (familyByName.has(name)) throw new Error(`Duplicate family: ${name}`);
      familyByName.set(name, {
        name,
        status: status as CatalogStatus,
        itemClass: itemClass.trim() as CatalogClass,
        items: itemIds.split(",").map((id) => id.trim()),
        description: description.trim(),
      });
      continue;
    }
    const itemMatch = line.match(itemLine);
    if (itemMatch) {
      const [, id, title, family] = itemMatch;
      itemRows.push({ id, title, family });
    }
  }

  if (familyByName.size !== 122) throw new Error(`Expected 122 families, found ${familyByName.size}`);
  if (itemRows.length !== 301) throw new Error(`Expected 301 catalog items, found ${itemRows.length}`);
  const seen = new Set<string>();
  const items: CatalogItem[] = itemRows.map(({ id, title, family }) => {
    if (seen.has(id)) throw new Error(`Duplicate catalog id: ${id}`);
    seen.add(id);
    const metadata = familyByName.get(family);
    if (!metadata) throw new Error(`${id} points to undefined family: ${family}`);
    if (!metadata.items.includes(id)) throw new Error(`${id} missing from family membership: ${family}`);
    return { id, title, family, status: metadata.status, itemClass: metadata.itemClass };
  });
  for (const family of familyByName.values()) {
    for (const id of family.items) {
      if (!seen.has(id)) throw new Error(`${family.name} references missing item: ${id}`);
    }
  }
  for (const [prefix, first, last, width] of [["C", 1, 26, 2], ["A", 1, 105, 3], ["B", 1, 170, 3]] as const) {
    const expected = Array.from({ length: last - first + 1 }, (_, offset) => `${prefix}${String(first + offset).padStart(width, "0")}`);
    const actual = items.filter((item) => item.id.startsWith(prefix)).map((item) => item.id);
    if (actual.length !== expected.length) throw new Error(`Expected ${expected.length} ${prefix} items, found ${actual.length}`);
    for (const id of expected) if (!seen.has(id)) throw new Error(`Missing catalog id: ${id}`);
    for (const id of actual) if (!expected.includes(id)) throw new Error(`Unexpected catalog id: ${id}`);
  }
  return { families: [...familyByName.values()], items };
}

export function renderGeneratedCatalog(data: ReturnType<typeof parseCatalogSeed>): string {
  return `// Generated from docs/catalog-seed.md by the build-catalog script. Do not edit.\n` +
    `import type { CatalogItem, Family } from "./types.js";\n\n` +
    `export const FAMILIES: Family[] = ${JSON.stringify(data.families, null, 2)};\n\n` +
    `export const CATALOG_ITEMS: CatalogItem[] = ${JSON.stringify(data.items, null, 2)};\n`;
}
