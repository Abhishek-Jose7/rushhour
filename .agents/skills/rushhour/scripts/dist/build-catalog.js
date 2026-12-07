"use strict";

// src/catalog/build-catalog.ts
var import_promises = require("node:fs/promises");
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");

// src/catalog/parse-seed.ts
var familyLine = /^\| `([^`]+)` \| (D1|D2|CAT) \| ([^|]+) \| ([^|]+) \| (.+) \|$/;
var itemLine = /^\| ([CAB]\d{2,3}) \| (.+?) \| `([^`]+)` \|$/;
function parseCatalogSeed(seed) {
  const familyByName = /* @__PURE__ */ new Map();
  const itemRows = [];
  for (const line of seed.split(/\r?\n/)) {
    const familyMatch = line.match(familyLine);
    if (familyMatch) {
      const [, name, status, itemClass, itemIds, description] = familyMatch;
      if (familyByName.has(name)) throw new Error(`Duplicate family: ${name}`);
      familyByName.set(name, {
        name,
        status,
        itemClass: itemClass.trim(),
        items: itemIds.split(",").map((id) => id.trim()),
        description: description.trim()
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
  const seen = /* @__PURE__ */ new Set();
  const items = itemRows.map(({ id, title, family }) => {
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
  for (const [prefix, first, last, width] of [["C", 1, 26, 2], ["A", 1, 105, 3], ["B", 1, 170, 3]]) {
    const expected = Array.from({ length: last - first + 1 }, (_, offset) => `${prefix}${String(first + offset).padStart(width, "0")}`);
    const actual = items.filter((item) => item.id.startsWith(prefix)).map((item) => item.id);
    if (actual.length !== expected.length) throw new Error(`Expected ${expected.length} ${prefix} items, found ${actual.length}`);
    for (const id of expected) if (!seen.has(id)) throw new Error(`Missing catalog id: ${id}`);
    for (const id of actual) if (!expected.includes(id)) throw new Error(`Unexpected catalog id: ${id}`);
  }
  return { families: [...familyByName.values()], items };
}
function renderGeneratedCatalog(data) {
  return `// Generated from docs/catalog-seed.md by the build-catalog script. Do not edit.
import type { CatalogItem, Family } from "./types.js";

export const FAMILIES: Family[] = ${JSON.stringify(data.families, null, 2)};

export const CATALOG_ITEMS: CatalogItem[] = ${JSON.stringify(data.items, null, 2)};
`;
}

// src/catalog/build-catalog.ts
async function main() {
  const root = process.cwd();
  const seed = await (0, import_promises.readFile)((0, import_node_path.resolve)(root, "docs/catalog-seed.md"), "utf8");
  const parsed = parseCatalogSeed(seed);
  await (0, import_promises.writeFile)((0, import_node_path.resolve)(root, "src/catalog/seed.generated.ts"), renderGeneratedCatalog(parsed), "utf8");
  const recipeDir = (0, import_node_path.resolve)(root, "skills/rushhour/references/rules");
  await (0, import_promises.mkdir)(recipeDir, { recursive: true });
  for (const family of parsed.families.filter((entry) => entry.status === "D2")) {
    const recipePath = (0, import_node_path.resolve)(recipeDir, `${family.name}.md`);
    if ((0, import_node_fs.existsSync)(recipePath)) continue;
    const recipe = `# ${family.name}

Status: planned. This family remains UNVERIFIED until its detector is implemented and reviewed.

Catalog scope: ${family.description}

Do not infer a pass or recommend a change from this placeholder.
`;
    await (0, import_promises.writeFile)(recipePath, recipe, "utf8");
  }
  process.stdout.write(`Generated catalog: ${parsed.items.length} items, ${parsed.families.length} families
`);
}
void main();
