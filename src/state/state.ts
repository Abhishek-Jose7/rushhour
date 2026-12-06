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
  lastDiff?: SnapshotDiff;
}

export interface RouteDelta {
  route: string;
  metric: keyof RouteInventory;
  before: number;
  after: number;
}

export interface SnapshotDiff {
  fixed: Finding[];
  regressions: Finding[];
  stale: Finding[];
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

export interface BudgetConfig {
  defaults: {
    maxDbCalls: number;
    maxOutboundFetches: number;
    maxSequentialAwaits: number;
    maxClientComponents: number;
    maxHeavyImports: number;
  };
  routes: Record<string, Partial<BudgetConfig["defaults"]>>;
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
  if (!existsSync(budgetsPath)) await writeFile(budgetsPath, JSON.stringify({ defaults: { maxDbCalls: 5, maxOutboundFetches: 5, maxSequentialAwaits: 3, maxClientComponents: 2, maxHeavyImports: 0 }, routes: {} }, null, 2) + "\n");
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
