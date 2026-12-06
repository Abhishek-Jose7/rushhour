import { readdirSync, readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import ignore from "ignore";
import { Project, type SourceFile } from "ts-morph";
import type { RouteInventory } from "./types.js";
import { inventoryRoutes } from "./routes.js";

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"]);
const ALWAYS_IGNORED_DIRS = new Set(["node_modules", ".next", ".git", "dist", "build", "coverage", ".agents", ".rushhour"]);
const DEFAULT_IGNORED_DIRS = new Set(["tests", "scripts", "e2e", "migrations"]);
const BATCH_SIZE = 128;

export interface ProjectLoadOptions {
  maxFiles?: number;
  includeTests?: boolean;
}

interface IgnoreFile {
  base: string;
  matcher: ReturnType<typeof ignore>;
  hasNegation: boolean;
}

export interface ProjectScan {
  project: Project;
  sourceFiles: SourceFile[];
  routes: RouteInventory[];
  sourceRoutes: Map<string, string[]>;
  warnings: string[];
}

function slash(path: string): string { return path.split(sep).join("/"); }

function readIgnoreFile(directory: string): IgnoreFile | undefined {
  const path = resolve(directory, ".gitignore");
  try {
    const contents = readFileSync(path, "utf8");
    return { base: directory, matcher: ignore().add(contents), hasNegation: /^\s*!/m.test(contents) };
  } catch {
    return undefined;
  }
}

function ignoredByGit(files: IgnoreFile[], root: string, path: string): boolean {
  return files.some(({ base, matcher }) => {
    const relativePath = slash(relative(base, path));
    return relativePath !== ".." && !relativePath.startsWith("../") && matcher.ignores(relativePath);
  });
}

function alwaysExcluded(root: string, path: string, includeTests: boolean): boolean {
  const relativePath = slash(relative(root, path));
  const pieces = relativePath.split("/");
  const file = pieces.at(-1) ?? "";
  if (pieces.some((part) => ALWAYS_IGNORED_DIRS.has(part)) || file.startsWith(".env")) return true;
  if (!includeTests && pieces.some((part) => DEFAULT_IGNORED_DIRS.has(part))) return true;
  if (!includeTests && /\.(?:test|spec|stories)\.[^.]+$/i.test(file)) return true;
  return false;
}

function discoverSourceFiles(root: string, options: ProjectLoadOptions): { paths: string[]; truncated: boolean } {
  const maxFiles = options.maxFiles ?? 5000;
  const includeTests = options.includeTests ?? false;
  if (!Number.isInteger(maxFiles) || maxFiles < 1) throw new Error("--max-files must be a positive integer.");

  const paths: string[] = [];
  let truncated = false;
  const walk = (directory: string, inheritedIgnores: IgnoreFile[]) => {
    if (truncated) return;
    const local = readIgnoreFile(directory);
    const ignoreFiles = local ? [...inheritedIgnores, local] : inheritedIgnores;
    let entries;
    try { entries = readdirSync(directory, { withFileTypes: true }); }
    catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const path = resolve(directory, entry.name);
      if (alwaysExcluded(root, path, includeTests)) continue;
      const gitIgnored = ignoredByGit(ignoreFiles, root, path);
      if (entry.isDirectory()) {
        if (gitIgnored && !ignoreFiles.some((item) => item.hasNegation)) continue;
        walk(path, ignoreFiles);
      } else if (entry.isFile() && !gitIgnored && SOURCE_EXTENSIONS.has(`.${entry.name.split(".").at(-1) ?? ""}`)) {
        if (paths.length === maxFiles) { truncated = true; return; }
        paths.push(path);
      }
      if (truncated) return;
    }
  };

  walk(root, []);
  return { paths, truncated };
}

export function loadProject(rootPath: string, options: ProjectLoadOptions = {}): ProjectScan {
  const root = resolve(rootPath);
  const { paths, truncated } = discoverSourceFiles(root, options);
  const project = new Project({ skipAddingFilesFromTsConfig: true, useInMemoryFileSystem: false });
  for (let index = 0; index < paths.length; index += BATCH_SIZE) {
    for (const path of paths.slice(index, index + BATCH_SIZE)) project.addSourceFileAtPath(path);
  }
  const sourceFiles = project.getSourceFiles().filter((file) => !alwaysExcluded(root, file.getFilePath(), options.includeTests ?? false));
  const inventory = inventoryRoutes(project, sourceFiles, root);
  const warnings = truncated
    ? [`Source file cap (${options.maxFiles ?? 5000}) reached; scan is partial. Use --max-files N to raise the cap.`]
    : [];
  return { project, sourceFiles, routes: inventory.routes, sourceRoutes: inventory.sourceRoutes, warnings };
}

export function disposeProject(scan: ProjectScan): void {
  for (const sourceFile of scan.project.getSourceFiles()) scan.project.removeSourceFile(sourceFile);
  scan.sourceFiles.length = 0;
}
