import { relative, sep } from "node:path";
import { SyntaxKind, type Project, type SourceFile } from "ts-morph";
import type { RouteInventory } from "./types.js";

const dbCall = /^(findMany|findFirst|findUnique|findOne|create|update|delete|upsert|query|execute|select|insert|updateTable|deleteFrom|\$queryRaw|\$executeRaw)$/i;
const heavyPackage = /^(lodash|moment|@fortawesome\/free-solid-svg-icons|react-icons)$/;

export function routeFromFile(filePath: string, root: string): { route: string; kind: RouteInventory["kind"] } | undefined {
  const path = relative(root, filePath).split(sep).join("/");
  const app = path.match(/^(?:src\/)?app\/(.+)\/(page|route|layout)\.[cm]?[jt]sx?$/);
  if (app) return { route: `/${app[1].replace(/\/(page|route|layout)$/, "").replace(/\[[^/]+\]/g, ":param")}`, kind: app[2] === "route" ? "api" : "page" };
  const rootApp = path.match(/^(?:src\/)?app\/(page|route|layout)\.[cm]?[jt]sx?$/);
  if (rootApp) return { route: "/", kind: rootApp[1] === "route" ? "api" : "page" };
  const page = path.match(/^(?:src\/)?pages\/(.+)\.[cm]?[jt]sx?$/);
  if (page) return { route: `/${page[1].replace(/\/(index)$/, "").replace(/\[[^/]+\]/g, ":param")}`, kind: page[1].startsWith("api/") ? "api" : "page" };
  const rootPage = path.match(/^(?:src\/)?pages\/(index|_app|_document)\.[cm]?[jt]sx?$/);
  if (rootPage && rootPage[1] === "index") return { route: "/", kind: "page" };
  return undefined;
}

export function inventoryRoutes(project: Project, sourceFiles: SourceFile[], root: string): RouteInventory[] {
  const routes: RouteInventory[] = [];
  for (const sourceFile of sourceFiles) {
    const detected = routeFromFile(sourceFile.getFilePath(), root);
    if (!detected) continue;
    const calls = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression);
    const dbCalls = calls.filter((node) => dbCall.test(node.getExpression().getText().split(".").pop() ?? "")).length;
    const outboundFetches = calls.filter((node) => node.getExpression().getText() === "fetch").length;
    const awaits = sourceFile.getDescendantsOfKind(SyntaxKind.AwaitExpression).length;
    const clientComponents = sourceFile.getFullText().trimStart().startsWith('"use client"') || sourceFile.getFullText().trimStart().startsWith("'use client'") ? 1 : 0;
    const heavyImports = sourceFile.getImportDeclarations().filter((item) => heavyPackage.test(item.getModuleSpecifierValue())).length;
    const importance = /(^\/|auth|dashboard|users|posts|search)/i.test(detected.route) ? 2 : 1;
    routes.push({
      ...detected,
      file: relative(root, sourceFile.getFilePath()).split(sep).join("/"),
      dbCalls,
      outboundFetches,
      sequentialAwaits: Math.max(0, awaits - 1),
      clientComponents,
      heavyImports,
      priority: importance * (1 + dbCalls + outboundFetches),
    });
  }
  return routes.sort((a, b) => b.priority - a.priority || a.route.localeCompare(b.route) || a.file.localeCompare(b.file));
}
