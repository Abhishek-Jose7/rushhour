import type { Finding } from "../rules/types.js";
import type { CatalogItem, Family } from "../catalog/types.js";
import type { Snapshot, SnapshotDiff, ToolConfig, Waiver } from "../state/state.js";
import { PRODUCT_NAME } from "../product.js";
import { plannedFamilies } from "../rules/registry.js";

export type Diff = SnapshotDiff;

export type ScaleState = "unknown" | "below" | "above";

function key(finding: Finding): string {
  return `${finding.family}:${finding.evidence.file}:${finding.evidence.line}`;
}

export function diffSnapshots(previous: Snapshot | null, current: Snapshot): Diff {
  if (!previous) return { fixed: [], regressions: [], stale: [], routeDeltas: [] };
  const oldByKey = new Map(previous.findings.map((finding) => [key(finding), finding]));
  const currentByKey = new Map(current.findings.map((finding) => [key(finding), finding]));
  const stale = previous.findings.filter((finding) => current.fileHashes[finding.evidence.file] !== finding.evidence.hash);
  const staleKeys = new Set(stale.map(key));
  const oldFamilyFiles = new Set(previous.findings.map((finding) => `${finding.family}:${finding.evidence.file}`));
  const regressions = current.findings.filter((finding) => !oldByKey.has(key(finding)) && !oldFamilyFiles.has(`${finding.family}:${finding.evidence.file}`));
  const fixed = previous.findings.filter((finding) => !currentByKey.has(key(finding)) && !staleKeys.has(key(finding)));
  const metricKeys = ["dbCalls", "outboundFetches", "sequentialAwaits", "clientComponents", "heavyImports"] as const;
  const oldRoutes = new Map(previous.routes.map((route) => [route.route, route]));
  const routeDeltas = current.routes.flatMap((route) => {
    const old = oldRoutes.get(route.route);
    if (!old) return [];
    return metricKeys.filter((metric) => old[metric] !== route[metric]).map((metric) => ({ route: route.route, metric, before: old[metric], after: route[metric] }));
  }).sort((a, b) => a.route.localeCompare(b.route) || a.metric.localeCompare(b.metric));
  return { fixed, regressions, stale, routeDeltas };
}

function oneLine(value: string): string { return value.replace(/[\r\n]+/g, " ").trim(); }

export function scaleState(config: ToolConfig | null): ScaleState {
  if (!config || config.expectedUsers === null || config.targetRps === null) return "unknown";
  const gate = config.scaleGate ?? { expectedUsers: 10000, targetRps: 100 };
  return config.expectedUsers >= gate.expectedUsers || config.targetRps >= gate.targetRps ? "above" : "below";
}

export function renderReport(snapshot: Snapshot, families: Family[], items: CatalogItem[], diff: Diff, scale: ScaleState = "unknown", waivers: Waiver[] = []): string {
  const byRoute = new Map<string, Finding[]>();
  const today = new Date().toISOString().slice(0, 10);
  const activeWaivers = waivers.filter((waiver) => /^\d{4}-\d{2}-\d{2}$/.test(waiver.expires) && waiver.expires >= today && waiver.reason.trim());
  const expiredWaivers = waivers.filter((waiver) => !activeWaivers.includes(waiver));
  const isWaived = (finding: Finding) => activeWaivers.some((waiver) => waiver.family === finding.family && (!waiver.route || waiver.route === finding.route));
  for (const finding of snapshot.findings) if (!isWaived(finding)) byRoute.set(finding.route, [...(byRoute.get(finding.route) ?? []), finding]);
  const plannedSet = new Set(plannedFamilies());
  const planned = families.filter((family) => family.status === "D2" && plannedSet.has(family.name));
  const scaleGated = families.filter((family) => family.itemClass === "scale-gated");
  const measure = families.filter((family) => family.itemClass === "measure-only");
  const manual = families.filter((family) => family.itemClass === "manual");
  const fixedLines = diff.fixed.length ? diff.fixed.map((finding) => `- ${finding.family} on ${finding.route} no longer appears in the static scan.`) : ["- No findings cleared since the previous snapshot."];
  const improvingDeltas = diff.routeDeltas.filter((delta) => delta.after < delta.before);
  const worseningDeltas = diff.routeDeltas.filter((delta) => delta.after > delta.before);
  const lines = [
    `# ${PRODUCT_NAME} report`,
    "",
    "Evidence in this report is static or config-only. No runtime or production measurements were collected.",
    "",
    "## Fixed",
    ...fixedLines,
    ...improvingDeltas.map((delta) => `- ${delta.route} ${delta.metric}: ${delta.before} → ${delta.after}.`),
    "",
    "## Open",
  ];
  if (!snapshot.stack.supported) lines.push("- Unsupported stack: framework-specific rules were disabled.");
  if (byRoute.size === 0 && snapshot.stack.supported) lines.push(snapshot.findings.length ? "- No open findings; matching findings are waived." : "- No implemented static findings.");
  for (const delta of worseningDeltas) lines.push(`- ${delta.route} ${delta.metric} increased: ${delta.before} → ${delta.after}.`);
  const routePriority = new Map(snapshot.routes.map((route) => [route.route, route.priority]));
  for (const [route, findings] of [...byRoute.entries()].sort(([a], [b]) => (routePriority.get(b) ?? 0) - (routePriority.get(a) ?? 0) || a.localeCompare(b))) {
    lines.push(`### ${route}`);
    for (const finding of findings) {
      lines.push(`- **${finding.ruleId}** — ${oneLine(finding.message)} (${finding.evidence.file}:${finding.evidence.line}; ${finding.evidenceLevel}; ${finding.confidence} confidence; open). ${oneLine(finding.whyItHurts)}`);
    }
  }
  lines.push("", "## Stale", ...diff.stale.map((finding) => `- ${finding.family} at ${finding.evidence.file}:${finding.evidence.line}: referenced file hash changed; review again.`));
  lines.push("", "## Not yet", ...(scale === "above" ? [] : scaleGated.map((family) => `- ${family.name}: ${scale === "unknown" ? "scale target is unset" : "expected users and RPS are below the configured scale gate"}; no recommendation is made.`)));
  lines.push("", "## Advisory", ...(scale === "above" ? scaleGated.map((family) => `- ${family.name}: scale gate met; advisory only. Review references for trade-offs.`) : []));
  lines.push("", "## Unverified", ...planned.map((family) => `- ${family.name}: planned static detector; no pass is claimed.`), ...measure.map((family) => `- ${family.name}: requires human or CI measurement; see scripts/measure/README.md.`), ...manual.map((family) => `- ${family.name}: MANUAL review required; no automatic pass is claimed.`));
  lines.push("", "## Waived", ...activeWaivers.map((waiver) => `- ${waiver.family}${waiver.route ? ` on ${waiver.route}` : ""}: ${oneLine(waiver.reason)} (expires ${waiver.expires}).`), ...expiredWaivers.map((waiver) => `- ${waiver.family}: waiver expired or invalid; related findings remain open.`));
  lines.push("", "## Coverage", `- Catalog: ${items.length}/${items.length} items across ${families.length} families.`, `- D1 implemented: ${families.filter((family) => family.status === "D1").length} families in the full registry; findings listed above are static only.`, `- Routes inventoried: ${snapshot.routes.length}.`);
  lines.push(`- Security pack: ${items.filter((item) => item.itemClass === "security-pack").length} catalog entries, not audited.`);
  lines.push(`- Not-a-check items: ${items.filter((item) => item.itemClass === "not-a-check").length}; never scored.`);
  lines.push(`- D2 static detectors: ${families.filter((family) => family.status === "D2" && !plannedSet.has(family.name)).length} implemented; ${planned.length} remain unverified.`);
  if (diff.regressions.length) lines.push(`- Regressions: ${diff.regressions.length} new finding(s).`);
  if (diff.stale.length) lines.push(`- Stale evidence: ${diff.stale.length} finding(s) reference files changed since the previous snapshot.`);
  lines.push("");
  return lines.join("\n");
}
