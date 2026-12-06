import { dirname, relative, resolve, sep } from "node:path";
import { SyntaxKind, type Project, type SourceFile } from "ts-morph";
import type { RouteInventory } from "./types.js";

const dbCall = /^(findMany|findFirst|findUnique|findOne|create|update|delete|upsert|query|execute|select|insert|updateTable|deleteFrom|\$queryRaw|\$executeRaw)$/i;
const heavyPackage = /^(lodash|moment|@fortawesome\/free-solid-svg-icons|react-icons)$/;

export function routeFromFile(filePath: string, root: string): { route: string; kind: RouteInventory["kind"] } | undefined {
  const path = relative(root, filePath).split(sep).join("/");
  const app = path.match(/^(?:src\/)?app\/(.+)\/(page|route)\.[cm]?[jt]sx?$/);
  if (app) {
    const routePath = app[1].replace(/\/(page|route)$/, "").split("/").filter((segment) => !/^\([^/]+\)$/.test(segment) && !segment.startsWith("@")).join("/").replace(/\[[^/]+\]/g, ":param");
    return { route: routePath ? `/${routePath}` : "/", kind: app[2] === "route" ? "api" : "page" };
  }
  const rootApp = path.match(/^(?:src\/)?app\/(page|route)\.[cm]?[jt]sx?$/);
  if (rootApp) return { route: "/", kind: rootApp[1] === "route" ? "api" : "page" };
  const page = path.match(/^(?:src\/)?pages\/(.+)\.[cm]?[jt]sx?$/);
  if (page && !/^_(?:app|document)(?:\/|$)/.test(page[1])) {
    const routePath = page[1] === "index" ? "" : page[1].replace(/\/index$/, "");
    return { route: `/${routePath.replace(/\[[^/]+\]/g, ":param")}`, kind: page[1].startsWith("api/") ? "api" : "page" };
  }
  return undefined;
}

function isClient(file: SourceFile): boolean {
  return /^\s*["']use client["']\s*;?/m.test(file.getFullText());
}

function sequentialAwaitCount(file: SourceFile): number {
  let count = 0;
  for (const block of file.getDescendantsOfKind(SyntaxKind.Block)) {
    const statements = block.getStatements();
    for (let index = 1; index < statements.length; index++) {
      const previous = statements[index - 1];
      const current = statements[index];
      if (!previous.getDescendantsOfKind(SyntaxKind.AwaitExpression).length || !current.getDescendantsOfKind(SyntaxKind.AwaitExpression).length) continue;
      const priorNames = previous.getDescendantsOfKind(SyntaxKind.VariableDeclaration).flatMap((declaration) => {
        const nameNode = declaration.getNameNode();
        return nameNode.getKind() === SyntaxKind.Identifier ? [nameNode.getText()] : nameNode.getDescendantsOfKind(SyntaxKind.Identifier).map((identifier) => identifier.getText());
      }).filter((name) => /^[\w$]+$/.test(name));
      const currentNames = new Set(current.getDescendantsOfKind(SyntaxKind.Identifier).map((identifier) => identifier.getText()));
      if (priorNames.some((name) => currentNames.has(name))) continue;
      count++;
    }
  }
  return count;
}

function importTree(project: Project, entry: SourceFile): SourceFile[] {
  const visited = new Map<string, SourceFile>();
  const queue = [entry];
  while (queue.length) {
    const current = queue.shift()!;
    const currentPath = resolve(current.getFilePath());
    if (visited.has(currentPath)) continue;
    visited.set(currentPath, current);
    for (const declaration of current.getImportDeclarations()) {
      const specifier = declaration.getModuleSpecifierValue();
      if (!specifier.startsWith(".")) continue;
      const base = resolve(dirname(currentPath), specifier);
      const candidates = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts"].map((extension) => `${base}${extension}`).concat(["index.ts", "index.tsx", "index.js", "index.jsx"].map((name) => resolve(base, name)));
      const imported = candidates.map((candidate) => project.getSourceFile(candidate)).find(Boolean);
      if (imported) queue.push(imported);
    }
  }
  return [...visited.values()];
}

function implicitParents(project: Project, sourceFile: SourceFile, detectedKind: RouteInventory["kind"], root: string): SourceFile[] {
  if (detectedKind !== "page") return [];
  const relativePath = relative(root, sourceFile.getFilePath()).split(sep).join("/");
  const parents: SourceFile[] = [];
  if (/^(?:src\/)?app\//.test(relativePath)) {
    const appPrefix = relativePath.startsWith("src/app/") ? "src/app" : "app";
    const dir = relativePath.slice(0, relativePath.lastIndexOf("/"));
    const dirs = dir.split("/");
    let current = "";
    for (const part of dirs) {
      current = current ? `${current}/${part}` : part;
      if (current === appPrefix || current.startsWith(`${appPrefix}/`)) {
        for (const extension of ["tsx", "ts", "jsx", "js"]) {
          const candidate = project.getSourceFile(resolve(root, `${current}/layout.${extension}`));
          if (candidate) { parents.push(candidate); break; }
        }
      }
    }
  } else if (/^(?:src\/)?pages\//.test(relativePath)) {
    const pagesPrefix = relativePath.startsWith("src/pages/") ? "src/pages" : "pages";
    for (const extension of ["tsx", "ts", "jsx", "js"]) {
      const candidate = project.getSourceFile(resolve(root, `${pagesPrefix}/_app.${extension}`));
      if (candidate) { parents.push(candidate); break; }
    }
  }
  return parents;
}

export function inventoryRoutes(project: Project, sourceFiles: SourceFile[], root: string): RouteInventory[] {
  const routes: RouteInventory[] = [];
  for (const sourceFile of sourceFiles) {
    const sourceText = sourceFile.getFullText();
    const relativeFile = relative(root, sourceFile.getFilePath()).split(sep).join("/");
    const actionFile = /^\s*["']use server["']\s*;?/m.test(sourceText) || /function\s+\w+\s*\([^)]*\)\s*\{\s*["']use server["']/.test(sourceText);
    const detected = routeFromFile(sourceFile.getFilePath(), root) ?? (actionFile ? { route: `action:${relativeFile.replace(/\.[^.]+$/, "")}`, kind: "action" as const } : undefined);
    if (!detected) continue;
    const tree = [...new Map([sourceFile, ...implicitParents(project, sourceFile, detected.kind, root)].flatMap((entry) => importTree(project, entry)).map((entry) => [resolve(entry.getFilePath()), entry])).values()];
    const dbCalls = tree.reduce((total, file) => total + file.getDescendantsOfKind(SyntaxKind.CallExpression).filter((node) => dbCall.test(node.getExpression().getText().split(".").pop() ?? "")).length, 0);
    const outboundFetches = tree.reduce((total, file) => total + file.getDescendantsOfKind(SyntaxKind.CallExpression).filter((node) => node.getExpression().getText() === "fetch").length, 0);
    const sequentialAwaits = tree.reduce((total, file) => total + sequentialAwaitCount(file), 0);
    const clientComponents = tree.filter(isClient).length;
    const heavyImports = tree.reduce((total, file) => total + file.getImportDeclarations().filter((item) => heavyPackage.test(item.getModuleSpecifierValue())).length, 0);
    const importance = detected.route === "/" ? 4 : /auth|dashboard/i.test(detected.route) ? 3 : /users|posts|search|\/api\//i.test(detected.route) ? 2 : 1;
    routes.push({
      ...detected,
      file: relative(root, sourceFile.getFilePath()).split(sep).join("/"),
      dbCalls,
      outboundFetches,
      sequentialAwaits,
      clientComponents,
      heavyImports,
      priority: importance,
    });
  }
  return routes.sort((a, b) => b.priority - a.priority || a.route.localeCompare(b.route) || a.file.localeCompare(b.file));
}
