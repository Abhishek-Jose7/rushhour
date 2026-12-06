import { resolve } from "node:path";
import type { AppStack } from "./types.js";
import { detectStack } from "./stack.js";
import { loadProject, type ProjectLoadOptions, type ProjectScan } from "./project.js";

export interface Detection {
  root: string;
  stack: AppStack;
  project: ProjectScan;
}

export function detect(rootPath: string, options: ProjectLoadOptions = {}): Detection {
  const root = resolve(rootPath);
  return { root, stack: detectStack(root), project: loadProject(root, options) };
}
