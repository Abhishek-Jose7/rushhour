import type { Finding } from "../rules/types.js";
import type { CatalogItem, Family } from "../catalog/types.js";
import type { RouteBudgetStatus, Snapshot, SnapshotDiff, ToolConfig, Waiver } from "../state/state.js";
import { PRODUCT_NAME } from "../product.js";
import { implementedD1Families, plannedFamilies } from "../rules/registry.js";
import { groupFindingsIntoIssues, issueGroupKey } from "./issues.js";
import type { PlaceLabels } from "./plain-language.js";

export type Diff = SnapshotDiff;

export type ScaleState = "unknown" | "below" | "above";

export function diffSnapshots(previous: Snapshot | null, current: Snapshot, labels: PlaceLabels = {}): Diff {
  if (!previous) return { resolved: [], needsReview: [], new: [], routeDeltas: [] };
  const oldGroups = new Map(groupFindingsIntoIssues(previous.findings, labels).map((issue) => [issueGroupKey(issue.representative, labels), issue]));
  const currentGroups = new Map(groupFindingsIntoIssues(current.findings, labels).map((issue) => [issueGroupKey(issue.representative, labels), issue]));
  const resolved: Finding[] = [];
  const needsReview: Finding[] = [];
  const newFindings: Finding[] = [];
  for (const group of new Set([...oldGroups.keys(), ...currentGroups.keys()])) {
    const oldIssue = oldGroups.get(group);
    const currentIssue = currentGroups.get(group);
    const sourceChanged = oldIssue && currentIssue
      ? Boolean(previous.fileHashes[oldIssue.file] && current.fileHashes[currentIssue.file] && previous.fileHashes[oldIssue.file] !== current.fileHashes[currentIssue.file])
      : Boolean(oldIssue && previous.fileHashes[oldIssue.file] && current.fileHashes[oldIssue.file] && previous.fileHashes[oldIssue.file] !== current.fileHashes[oldIssue.file]);
    if (oldIssue && !currentIssue) {
      if (sourceChanged) needsReview.push(oldIssue.representative);
      else resolved.push(oldIssue.representative);
    }
    if (!oldIssue && currentIssue) newFindings.push(currentIssue.representative);
    if (oldIssue && currentIssue && sourceChanged) {
      needsReview.push(currentIssue.representative);
    }
  }
  const metricKeys = ["dbCalls", "outboundFetches", "sequentialAwaits", "clientComponents", "heavyImports"] as const;
  const oldRoutes = new Map(previous.routes.map((route) => [route.route, route]));
  const routeDeltas = current.routes.flatMap((route) => {
    const old = oldRoutes.get(route.route);
    if (!old) return [];
    return metricKeys.filter((metric) => !(metric === "dbCalls" && old.reachableDbCalls === undefined) && old[metric] !== route[metric]).map((metric) => ({ route: route.route, metric, before: old[metric], after: route[metric] }));
  }).sort((a, b) => a.route.localeCompare(b.route) || a.metric.localeCompare(b.metric));
  return { resolved, needsReview, new: newFindings, routeDeltas };
}

function oneLine(value: string): string { return value.replace(/[\r\n]+/g, " ").trim(); }

export function scaleState(config: ToolConfig | null): ScaleState {
  if (!config || config.expectedUsers === null || config.targetRps === null) return "unknown";
  const gate = config.scaleGate ?? { expectedUsers: 10000, targetRps: 100 };
  return config.expectedUsers >= gate.expectedUsers || config.targetRps >= gate.targetRps ? "above" : "below";
}

export function renderReport(snapshot: Snapshot, families: Family[], items: CatalogItem[], diff: Diff, scale: ScaleState = "unknown", waivers: Waiver[] = [], budgets: RouteBudgetStatus[] = []): string {
  const byRoute = new Map<string, Finding[]>();
  const today = new Date().toISOString().slice(0, 10);
  const activeWaivers = waivers.filter((waiver) => /^\d{4}-\d{2}-\d{2}$/.test(waiver.expires) && waiver.expires >= today && waiver.reason.trim());
  const expiredWaivers = waivers.filter((waiver) => !activeWaivers.includes(waiver));
  const isWaived = (finding: Finding) => activeWaivers.some((waiver) => waiver.family === finding.family && (!waiver.route || waiver.route === finding.route));
  const codeFindings = snapshot.findings.filter((finding) => finding.family !== "budgets-and-ci");
  for (const finding of codeFindings) if (!isWaived(finding)) byRoute.set(finding.route, [...(byRoute.get(finding.route) ?? []), finding]);
  const plannedSet = new Set(plannedFamilies());
  const planned = families.filter((family) => family.status === "D2" && plannedSet.has(family.name));
  const scaleGated = families.filter((family) => family.itemClass === "scale-gated");
  const measure = families.filter((family) => family.itemClass === "measure-only");
  const manual = families.filter((family) => family.itemClass === "manual");
  const resolvedLines = diff.resolved.length ? diff.resolved.map((finding) => `- ${finding.family} on ${finding.route} disappeared from unchanged source.`) : ["- No findings resolved since the last run."];
  const improvingDeltas = diff.routeDeltas.filter((delta) => delta.after < delta.before);
  const worseningDeltas = diff.routeDeltas.filter((delta) => delta.after > delta.before);
  const lines = [
    `# ${PRODUCT_NAME} report`,
    "",
    "Evidence in this report is static or config-only. No runtime or production measurements were collected.",
    "",
    "## Resolved",
    ...resolvedLines,
    ...improvingDeltas.map((delta) => `- ${delta.route} ${delta.metric}: ${delta.before} → ${delta.after}.`),
    "",
    "## Open",
  ];
  if (!snapshot.stack.supported) lines.push("- Unsupported stack: framework-specific rules were disabled.");
  if (byRoute.size === 0 && snapshot.stack.supported) lines.push(codeFindings.length ? "- No open findings; matching findings are waived." : "- No implemented static findings.");
  for (const delta of worseningDeltas) lines.push(`- ${delta.route} ${delta.metric} increased: ${delta.before} → ${delta.after}.`);
  const routePriority = new Map(snapshot.routes.map((route) => [route.route, route.priority]));
  for (const [route, findings] of [...byRoute.entries()].sort(([a], [b]) => (routePriority.get(b) ?? 0) - (routePriority.get(a) ?? 0) || a.localeCompare(b))) {
    lines.push(`### ${route}`);
    for (const finding of findings) {
      lines.push(`- **${finding.ruleId}** — ${oneLine(finding.message)} (${finding.evidence.file}:${finding.evidence.line}; ${finding.evidenceLevel}; ${finding.confidence} confidence; open). ${oneLine(finding.whyItHurts)}`);
    }
  }
  lines.push("", "## Needs review", ...diff.needsReview.map((finding) => `- ${finding.family} at ${finding.evidence.file}:${finding.evidence.line}: its file changed since the last run.`));
  lines.push("", "## Not yet", ...(scale === "above" ? [] : scaleGated.map((family) => `- ${family.name}: ${scale === "unknown" ? "scale target is unset" : "expected users and RPS are below the configured scale gate"}; no recommendation is made.`)));
  lines.push("", "## Advisory", ...(scale === "above" ? scaleGated.map((family) => `- ${family.name}: scale gate met; advisory only. Review references for trade-offs.`) : []));
  lines.push("", "## Unverified", ...planned.map((family) => `- ${family.name}: planned static detector; no pass is claimed.`), ...measure.map((family) => `- ${family.name}: requires human or CI measurement; see scripts/measure/README.md.`), ...manual.map((family) => `- ${family.name}: MANUAL review required; no automatic pass is claimed.`));
  lines.push("", "## Waived", ...activeWaivers.map((waiver) => `- ${waiver.family}${waiver.route ? ` on ${waiver.route}` : ""}: ${oneLine(waiver.reason)} (expires ${waiver.expires}).`), ...expiredWaivers.map((waiver) => `- ${waiver.family}: waiver expired or invalid; related findings remain open.`));
  lines.push("", "## Coverage", `- Catalog: ${items.length}/${items.length} items across ${families.length} families.`, `- D1 implemented: ${implementedD1Families().length} detector families; route budgets are tracked separately.`, `- Routes inventoried: ${snapshot.routes.length}.`);
  lines.push(`- Security pack: ${items.filter((item) => item.itemClass === "security-pack").length} catalog entries, not audited.`);
  lines.push(`- Not-a-check items: ${items.filter((item) => item.itemClass === "not-a-check").length}; never scored.`);
  lines.push(`- D2 static detectors: ${families.filter((family) => family.status === "D2" && !plannedSet.has(family.name)).length} implemented; ${planned.length} remain unverified.`);
  lines.push("", "## New since last run", ...(diff.new.length ? diff.new.map((finding) => `- ${finding.family} on ${finding.route} at ${finding.evidence.file}:${finding.evidence.line}.`) : ["- Nothing new."]));
  const increases = budgets.filter((entry) => entry.status === "increased");
  lines.push("", "## Route budgets");
  lines.push(...(increases.length ? increases.map((entry) => `- ${entry.route} ${entry.metric}: ${entry.current} is above its ratchet of ${entry.budget}.`) : ["- No route metrics increased beyond their saved ratchets."]));
  lines.push("");
  return lines.join("\n");
}
