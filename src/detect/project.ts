import { Project } from "ts-morph";
import { relative, sep } from "node:path";
import type { RouteInventory } from "./types.js";
import { inventoryRoutes } from "./routes.js";

export interface ProjectScan {
  project: Project;
  sourceFiles: ReturnType<Project["getSourceFiles"]>;
  routes: RouteInventory[];
}

export function loadProject(root: string): ProjectScan {
  const project = new Project({ skipAddingFilesFromTsConfig: true, useInMemoryFileSystem: false });
  const globs = ["ts", "tsx", "js", "jsx", "mjs", "cjs"].map((ext) => `${root.replace(/\\/g, "/")}/**/*.${ext}`);
  project.addSourceFilesAtPaths(globs);
  const excluded = ["node_modules", ".git", ".next", ".rushhour", "dist", "build"];
  const sourceFiles = project.getSourceFiles().filter((file) => {
    const path = relative(root, file.getFilePath()).split(sep).join("/");
    return !excluded.some((segment) => path.split("/").includes(segment));
  });
  return { project, sourceFiles, routes: inventoryRoutes(project, sourceFiles, root) };
}
