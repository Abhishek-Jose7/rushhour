import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseCatalogSeed, renderGeneratedCatalog } from "./parse-seed.js";

async function main(): Promise<void> {
  const root = process.cwd();
  const seed = await readFile(resolve(root, "docs/catalog-seed.md"), "utf8");
  const parsed = parseCatalogSeed(seed);
  await writeFile(resolve(root, "src/catalog/seed.generated.ts"), renderGeneratedCatalog(parsed), "utf8");
  const recipeDir = resolve(root, "skills/rushhour/references/rules");
  await mkdir(recipeDir, { recursive: true });
  for (const family of parsed.families.filter((entry) => entry.status === "D2")) {
    const recipePath = resolve(recipeDir, `${family.name}.md`);
    if (existsSync(recipePath)) continue;
    const recipe = `# ${family.name}\n\nStatus: planned. This family remains UNVERIFIED until its detector is implemented and reviewed.\n\nCatalog scope: ${family.description}\n\nDo not infer a pass or recommend a change from this placeholder.\n`;
    await writeFile(recipePath, recipe, "utf8");
  }
  process.stdout.write(`Generated catalog: ${parsed.items.length} items, ${parsed.families.length} families\n`);
}

void main();
