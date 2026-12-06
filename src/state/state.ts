import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PRODUCT_NAME } from "../product.js";
import type { Finding } from "../rules/types.js";
import type { AppStack, RouteInventory } from "../detect/types.js";

export interface Snapshot {
  stack: AppStack;
  findings: Finding[];
  routes: RouteInventory[];
  fileHashes: Record<string, string>;
}

export interface ToolConfig {
  expectedUsers: number | null;
  targetRps: number | null;
  scaleNotes: string;
}

export interface BudgetConfig {
  defaults: {
    maxDbCalls: number;
    maxOutboundFetches: number;
    maxSequentialAwaits: number;
    maxClientComponents: number;
    maxHeavyImports: number;
  };
  routes: Record<string, Partial<ToolConfig & BudgetConfig["defaults"]>>;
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
  const config = await readJson<ToolConfig | null>(configPath, null);
  if (!config) await writeFile(configPath, JSON.stringify({ expectedUsers: null, targetRps: null, scaleNotes: "Set an expected users or RPS target before scale-gated advice is enabled." }, null, 2) + "\n");
  const budgets = await readJson<BudgetConfig | null>(budgetsPath, null);
  if (!budgets) await writeFile(budgetsPath, JSON.stringify({ defaults: { maxDbCalls: 5, maxOutboundFetches: 5, maxSequentialAwaits: 3, maxClientComponents: 2, maxHeavyImports: 0 }, routes: {} }, null, 2) + "\n");
  const waivers = await readJson<unknown[] | null>(waiversPath, null);
  if (!waivers) await writeFile(waiversPath, "[]\n");
}

export async function readSnapshot(root: string): Promise<Snapshot | null> {
  return readJson<Snapshot | null>(join(root, `.${PRODUCT_NAME}`, "state.json"), null);
}

export async function writeSnapshot(root: string, snapshot: Snapshot): Promise<void> {
  await initializeState(root);
  const stable = { ...snapshot, findings: [...snapshot.findings].sort((a, b) => a.route.localeCompare(b.route) || a.ruleId.localeCompare(b.ruleId) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line) };
  await writeFile(join(root, `.${PRODUCT_NAME}`, "state.json"), JSON.stringify(stable, null, 2) + "\n", "utf8");
}
