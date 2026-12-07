import type { RouteInventory } from "../detect/types.js";
import { getRule, implementedFamilies } from "../rules/registry.js";
import type { Finding } from "../rules/types.js";

function severityWeight(finding: Finding): number { return finding.severity === "critical" ? 4 : finding.severity === "high" ? 3 : finding.severity === "medium" ? 2 : 1; }
function confidenceWeight(finding: Finding): number { return finding.confidence === "high" ? 3 : finding.confidence === "medium" ? 2 : 1; }

function findingRouteImportance(finding: Finding, routes: RouteInventory[]): number {
  const direct = routes.find((route) => route.route === finding.route);
  if (direct) return direct.priority;
  const candidateNames = [...finding.route.matchAll(/\/(?:[^, )]+)/g)].map((match) => match[0]);
  return Math.max(1, ...candidateNames.map((name) => routes.find((route) => route.route === name)?.priority ?? 1));
}

export function selectDefaultFindings(findings: Finding[], routes: RouteInventory[], limit = 20): Finding[] {
  const queues = new Map<string, Finding[]>();
  for (const item of findings) queues.set(item.ruleId, [...(queues.get(item.ruleId) ?? []), item]);
  const ruleOrder = [...queues.entries()].sort(([a, aItems], [b, bItems]) => {
    const confidenceA = getRule(a)?.confidence ?? "low";
    const confidenceB = getRule(b)?.confidence ?? "low";
    const weight = { high: 3, medium: 2, low: 1 };
    return weight[confidenceB] - weight[confidenceA] || aItems.length - bItems.length ||
      Math.max(...bItems.map((item) => severityWeight(item) * confidenceWeight(item) * findingRouteImportance(item, routes))) -
      Math.max(...aItems.map((item) => severityWeight(item) * confidenceWeight(item) * findingRouteImportance(item, routes))) || a.localeCompare(b);
  });
  const selected: Finding[] = [];
  const counts = new Map<string, number>();
  while (selected.length < limit) {
    let progressed = false;
    const usedRoutes = new Set<string>();
    for (const [rule, queue] of ruleOrder) {
      if ((counts.get(rule) ?? 0) >= 3) continue;
      const nextIndex = queue.findIndex((item) => !usedRoutes.has(item.route));
      if (nextIndex < 0) continue;
      const [item] = queue.splice(nextIndex, 1);
      selected.push(item);
      counts.set(rule, (counts.get(rule) ?? 0) + 1);
      usedRoutes.add(item.route);
      progressed = true;
      if (selected.length >= limit) break;
    }
    if (!progressed) break;
  }
  return selected;
}

export function ruleSummary(findings: Finding[], ruleFilter?: string): Array<{ rule: string; count: number; confidence: string }> {
  const names = ruleFilter ? [ruleFilter] : implementedFamilies();
  const counts = new Map<string, number>();
  for (const finding of findings) counts.set(finding.ruleId, (counts.get(finding.ruleId) ?? 0) + 1);
  const weight = { high: 3, medium: 2, low: 1 };
  return names.map((rule) => ({ rule, count: counts.get(rule) ?? 0, confidence: getRule(rule)?.confidence ?? "unknown" }))
    .sort((a, b) => weight[b.confidence as keyof typeof weight] - weight[a.confidence as keyof typeof weight] || a.count - b.count || a.rule.localeCompare(b.rule));
}
