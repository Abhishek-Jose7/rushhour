import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outdir = path.join(root, "skills", "rushhour", "scripts", "dist");
await mkdir(outdir, { recursive: true });
await writeFile(path.join(outdir, "package.json"), '{"type":"commonjs"}\n');
await build({ entryPoints: [path.join(root, "src", "catalog", "build-catalog.ts")], bundle: true, platform: "node", target: "node20", format: "cjs", outfile: path.join(outdir, "build-catalog.js") });
execFileSync(process.execPath, [path.join(outdir, "build-catalog.js")], { cwd: root, stdio: "inherit" });
await build({ entryPoints: [path.join(root, "src", "cli.ts")], bundle: true, platform: "node", target: "node20", format: "cjs", outfile: path.join(outdir, "rushhour.js"), banner: { js: "#!/usr/bin/env node" } });
