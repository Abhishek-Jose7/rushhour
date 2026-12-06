import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseCatalogSeed, renderGeneratedCatalog } from "./parse-seed.js";

async function main(): Promise<void> {
  const root = process.cwd();
  const seed = await readFile(resolve(root, "docs/catalog-seed.md"), "utf8");
  const parsed = parseCatalogSeed(seed);
  await writeFile(resolve(root, "src/catalog/seed.generated.ts"), renderGeneratedCatalog(parsed), "utf8");
  process.stdout.write(`Generated catalog: ${parsed.items.length} items, ${parsed.families.length} families\n`);
}

void main();
