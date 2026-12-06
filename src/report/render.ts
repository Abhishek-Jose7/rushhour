import type { Finding } from "../rules/types.js";
import type { CatalogItem, Family } from "../catalog/types.js";
import type { Snapshot } from "../state/state.js";
import { PRODUCT_NAME } from "../product.js";

export interface Diff {
  fixed: Finding[];
  regressions: Finding[];
  stale: Finding[];
}

function key(finding: Finding): string {
  return `${finding.family}:${finding.evidence.file}:${finding.evidence.line}`;
}

export function diffSnapshots(previous: Snapshot | null, current: Snapshot): Diff {
  if (!previous) return { fixed: [], regressions: [], stale: [] };
  const oldByKey = new Map(previous.findings.map((finding) => [key(finding), finding]));
  const currentByKey = new Map(current.findings.map((finding) => [key(finding), finding]));
  const regressions = current.findings.filter((finding) => !oldByKey.has(key(finding)));
  const staleKeys = new Set(previous.findings.filter((finding) => current.fileHashes[finding.evidence.file] !== finding.evidence.hash).map(key));
  const fixed = previous.findings.filter((finding) => !currentByKey.has(key(finding)) && !staleKeys.has(key(finding)));
  const stale = previous.findings.filter((finding) => staleKeys.has(key(finding)));
  return { fixed, regressions, stale };
}

function oneLine(value: string): string { return value.replace(/[\r\n]+/g, " ").trim(); }

export function renderReport(snapshot: Snapshot, families: Family[], items: CatalogItem[], diff: Diff): string {
  const byRoute = new Map<string, Finding[]>();
  for (const finding of snapshot.findings) byRoute.set(finding.route, [...(byRoute.get(finding.route) ?? []), finding]);
  const planned = families.filter((family) => family.status === "D2");
  const scaleGated = families.filter((family) => family.itemClass === "scale-gated");
  const measure = families.filter((family) => family.itemClass === "measure-only");
  const waived = families.filter((family) => family.itemClass === "manual");
  const staleKeys = new Set(diff.stale.map(key));
  const lines = [
    `# ${PRODUCT_NAME} report`,
    "",
    "Evidence in this report is static or config-only. No runtime or production measurements were collected.",
    "",
    "## Fixed",
    diff.fixed.length ? `- ${diff.fixed.length} finding(s) no longer present in the latest static scan.` : "- No static deltas recorded.",
    "",
    "## Open",
  ];
  if (!snapshot.stack.supported) lines.push("- Unsupported stack: framework-specific rules were disabled.");
  if (byRoute.size === 0 && snapshot.stack.supported) lines.push("- No implemented static findings.");
  for (const [route, findings] of [...byRoute.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`### ${route}`);
    for (const finding of findings) {
      const status = staleKeys.has(key(finding)) ? "stale" : "open";
      lines.push(`- **${finding.ruleId}** — ${oneLine(finding.message)} (${finding.evidence.file}:${finding.evidence.line}; ${finding.evidenceLevel}; ${finding.confidence} confidence; ${status}). ${oneLine(finding.whyItHurts)}`);
    }
  }
  lines.push("", "## Not yet", ...scaleGated.map((family) => `- ${family.name}: scale target is unspecified, so no scale recommendation is made.`));
  lines.push("", "## Unverified", ...planned.map((family) => `- ${family.name}: planned static detector; no pass is claimed.`), ...measure.map((family) => `- ${family.name}: requires human or CI measurement; see scripts/measure/README.md.`));
  lines.push("", "## Waived", ...waived.map((family) => `- ${family.name}: manual review required; no automatic pass is claimed.`));
  lines.push("", "## Coverage", `- Catalog: ${items.length}/${items.length} items across ${families.length} families.`, `- D1 implemented: ${families.filter((family) => family.status === "D1").length} families in the full registry; findings listed above are static only.`, `- Routes inventoried: ${snapshot.routes.length}.`);
  if (diff.regressions.length) lines.push(`- Regressions: ${diff.regressions.length} new finding(s).`);
  if (diff.stale.length) lines.push(`- Stale evidence: ${diff.stale.length} finding(s) reference files changed since the previous snapshot.`);
  lines.push("");
  return lines.join("\n");
}
