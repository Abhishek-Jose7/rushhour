import { ROUTE_BUDGET_METRICS, type BudgetConfig, type RouteBudgetStatus } from "./state.js";
import type { RouteInventory } from "../detect/types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Learn each route's first observed values, tighten on improvements, and never silently raise a limit. */
export function ratchetBudgets(previous: unknown, routes: RouteInventory[]): { config: BudgetConfig; statuses: RouteBudgetStatus[] } {
  const root = isRecord(previous) ? previous : {};
  const previousRoutes = isRecord(root.routes) ? root.routes : {};
  const nextRoutes: BudgetConfig["routes"] = {};
  const statuses: RouteBudgetStatus[] = [];

  for (const route of routes) {
    const oldValues = isRecord(previousRoutes[route.route]) ? previousRoutes[route.route] as Record<string, unknown> : {};
    const nextValues: Record<string, number> = {};
    for (const metric of ROUTE_BUDGET_METRICS) {
      const current = route[metric];
      const old = oldValues[metric];
      const prior = typeof old === "number" && Number.isFinite(old) && old >= 0 ? old : null;
      const status: RouteBudgetStatus["status"] = prior === null ? "recorded" : current > prior ? "increased" : current < prior ? "improved" : "within";
      const budget = prior === null || current < prior ? current : prior;
      nextValues[metric] = budget;
      statuses.push({ route: route.route, metric, previous: prior, current, budget, status });
    }
    nextRoutes[route.route] = nextValues;
  }

  // Keep ratchets for routes that temporarily disappear so they cannot reset by renaming files.
  for (const [route, values] of Object.entries(previousRoutes)) {
    if (route in nextRoutes || !isRecord(values)) continue;
    const retained: Record<string, number> = {};
    for (const metric of ROUTE_BUDGET_METRICS) {
      const value = values[metric];
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) retained[metric] = value;
    }
    nextRoutes[route] = retained;
  }

  return { config: { version: 1, routes: Object.fromEntries(Object.entries(nextRoutes).sort(([a], [b]) => a.localeCompare(b))) }, statuses };
}
