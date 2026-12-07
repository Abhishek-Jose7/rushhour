import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PRODUCT_NAME } from "../product.js";
import type { Finding } from "../rules/types.js";
import type { AppStack, RouteInventory } from "../detect/types.js";

export interface Snapshot {
  stack: AppStack;
  findings: Finding[];
  routes: RouteInventory[];
  fileHashes: Record<string, string>;
  budgetStatuses?: RouteBudgetStatus[];
  lastDiff?: SnapshotDiff;
}

export interface RouteDelta {
  route: string;
  metric: keyof RouteInventory;
  before: number;
  after: number;
}

export interface SnapshotDiff {
  resolved: Finding[];
  needsReview: Finding[];
  new: Finding[];
  routeDeltas: RouteDelta[];
}

export interface ToolConfig {
  expectedUsers: number | null;
  targetRps: number | null;
  scaleNotes: string;
  scaleGate: { expectedUsers: number; targetRps: number };
}

export interface Waiver {
  family: string;
  route?: string;
  reason: string;
  expires: string;
}

export const ROUTE_BUDGET_METRICS = ["dbCalls", "outboundFetches", "sequentialAwaits", "clientComponents", "heavyImports"] as const;
export type RouteBudgetMetric = typeof ROUTE_BUDGET_METRICS[number];
export type RouteBudgetValues = Partial<Record<RouteBudgetMetric, number>>;

export interface BudgetConfig {
  version: 1;
  routes: Record<string, RouteBudgetValues>;
}

export interface RouteBudgetStatus {
  route: string;
  metric: RouteBudgetMetric;
  previous: number | null;
  current: number;
  budget: number;
  status: "recorded" | "within" | "improved" | "increased";
}

export async function readJson<T>(path: string, fallback: T): Promise<T> {
  try { return JSON.parse(await readFile(path, "utf8")) as T; }
  catch { return fallback; }
}

export async function initializeState(root: string): Promise<void> {
  const stateDir = join(root, `.${PRODUCT_NAME}`);
  await mkdir(stateDir, { recursive: true });
  const configPath = join(stateDir, "config.json");
  const budgetsPath = join(stateDir, "budgets.json");
  const waiversPath = join(stateDir, "waivers.json");
  if (!existsSync(configPath)) await writeFile(configPath, JSON.stringify({ expectedUsers: null, targetRps: null, scaleNotes: "Set expected users and target RPS before scale-gated advice is enabled.", scaleGate: { expectedUsers: 10000, targetRps: 100 } }, null, 2) + "\n");
  if (!existsSync(budgetsPath)) await writeFile(budgetsPath, JSON.stringify({ version: 1, routes: {} }, null, 2) + "\n");
  if (!existsSync(waiversPath)) await writeFile(waiversPath, "[]\n");
}

export async function readSnapshot(root: string): Promise<Snapshot | null> {
  return readJson<Snapshot | null>(join(root, `.${PRODUCT_NAME}`, "state.json"), null);
}

export async function writeSnapshot(root: string, snapshot: Snapshot): Promise<void> {
  await initializeState(root);
  const stable = {
    ...snapshot,
    findings: [...snapshot.findings].sort((a, b) => a.route.localeCompare(b.route) || a.ruleId.localeCompare(b.ruleId) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line),
    fileHashes: Object.fromEntries(Object.entries(snapshot.fileHashes).sort(([a], [b]) => a.localeCompare(b))),
  };
  await writeFile(join(root, `.${PRODUCT_NAME}`, "state.json"), JSON.stringify(stable, null, 2) + "\n", "utf8");
}
