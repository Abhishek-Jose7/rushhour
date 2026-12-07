import type { Finding } from "../rules/types.js";
import type { RouteBudgetStatus, Snapshot, SnapshotDiff, ToolConfig, Waiver } from "../state/state.js";
import { PRODUCT_NAME } from "../product.js";
import { findingId } from "./finding-id.js";

type ReviewCategory = "Database" | "Requests" | "Rendering" | "AI";

const categories: Record<ReviewCategory, Set<string>> = {
  Database: new Set(["n-plus-one", "unbounded-query", "over-fetching", "missing-fk-index", "offset-pagination-large", "expensive-joins", "missing-bulk-ops", "unnecessary-count"]),
  Requests: new Set(["request-no-abort", "missing-timeout", "retry-no-backoff", "duplicate-fetch", "stale-response-race", "unbounded-promise-all", "sequential-awaits", "no-rate-limit", "upstream-failure-handling"]),
  Rendering: new Set(["overuse-use-client", "unvirtualized-long-list", "large-component-trees", "large-payloads", "unoptimized-images", "missing-code-splitting", "css-bloat", "font-loading", "hydration-mismatch"]),
  AI: new Set(["duplicate-llm-calls", "llm-no-timeout-or-429-handling", "non-streaming-llm-response", "token-budget", "prompt-caching", "rag-efficiency", "tool-call-waterfall"]),
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function plainText(value: string): string { return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim(); }

function isWaived(finding: Finding, waivers: Waiver[], today: string): boolean {
  return waivers.some((waiver) => waiver.family === finding.family && (!waiver.route || waiver.route === finding.route)
    && /^\d{4}-\d{2}-\d{2}$/.test(waiver.expires) && waiver.expires >= today && waiver.reason.trim());
}

function categoryFor(family: string): ReviewCategory {
  return (Object.keys(categories) as ReviewCategory[]).find((category) => categories[category].has(family)) ?? "Requests";
}

function titleFor(finding: Finding): string {
  if (/export\/account/i.test(finding.route) && finding.family === "unbounded-query") return "Account export may load every row at once";
  const titles: Record<string, string> = {
    "n-plus-one": "A loop may query the database once per item",
    "unbounded-query": "A list query has no visible result limit",
    "over-fetching": "The query loads more data than this route needs",
    "missing-fk-index": "A foreign-key lookup may lack an index",
    "offset-pagination-large": "Deep offset pagination may get slower over time",
    "request-no-abort": "A request can keep running after the view closes",
    "missing-timeout": "An upstream request has no visible timeout",
    "retry-no-backoff": "Retries may repeat without enough delay",
    "duplicate-fetch": "The same data may be fetched more than once",
    "stale-response-race": "An older response may overwrite newer data",
    "unbounded-promise-all": "Parallel work may grow with the whole collection",
    "sequential-awaits": "Independent work may be waiting in sequence",
    "unvirtualized-long-list": "A long list may render every row at once",
    "overuse-use-client": "This page may send avoidable code to the browser",
  };
  return titles[finding.family] ?? plainText(finding.message).replace(/[.!?]$/, "");
}

function confidenceLabel(finding: Finding): string { return `${finding.confidence} confidence`; }
function severityWeight(finding: Finding): number { return finding.severity === "critical" ? 4 : finding.severity === "high" ? 2 : 1; }
function confidenceWeight(finding: Finding): number { return finding.confidence === "high" ? 3 : finding.confidence === "medium" ? 2 : 1; }

function findingCard(finding: Finding): string {
  const command = `/rushhour fix ${findingId(finding)}`;
  const route = plainText(finding.route);
  const why = plainText(finding.whyItHurts).replace(/[.!?]$/, "");
  return `<article class="fix-card"><div class="fix-card-head"><span class="priority">Fix now</span><span class="confidence" title="Confidence describes how directly the source pattern supports this finding">${escapeHtml(confidenceLabel(finding))}</span></div><h3>${escapeHtml(titleFor(finding))}</h3><p class="finding-route">${escapeHtml(route)}</p><p class="why">${escapeHtml(why)}.</p><p class="location"><code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code><span>${escapeHtml(finding.evidenceLevel)} evidence</span></p><div class="command-row"><code>${escapeHtml(command)}</code><button type="button" data-copy="${escapeHtml(command)}" aria-label="Copy ${escapeHtml(command)}">Copy</button></div></article>`;
}

interface RouteFindingGroup {
  route: string;
  findings: Finding[];
  risk: number;
}

function groupByRoute(findings: Finding[], routePriorities: Map<string, number>): RouteFindingGroup[] {
  const grouped = new Map<string, Finding[]>();
  for (const finding of findings) grouped.set(finding.route, [...(grouped.get(finding.route) ?? []), finding]);
  return [...grouped.entries()].map(([route, routeFindings]) => ({
    route,
    findings: routeFindings,
    risk: routeFindings.reduce((sum, finding) => sum + severityWeight(finding) * confidenceWeight(finding), 0) * (routePriorities.get(route) ?? 1),
  })).sort((a, b) => b.risk - a.risk || a.route.localeCompare(b.route));
}

function routeLane(group: RouteFindingGroup, maxRisk: number, route: Snapshot["routes"][number] | undefined): string {
  const familyGroups = new Map<string, Finding[]>();
  for (const finding of group.findings) familyGroups.set(finding.family, [...(familyGroups.get(finding.family) ?? []), finding]);
  const segments = [...familyGroups.entries()].map(([family, findings]) => ({
    family,
    findings,
    weight: findings.reduce((sum, finding) => sum + severityWeight(finding) * confidenceWeight(finding), 0),
  })).sort((a, b) => b.weight - a.weight || a.family.localeCompare(b.family))
    .map(({ family, findings, weight }, index) => `<span class="lane-segment segment-${index % 5}" style="flex-grow:${weight}" title="${escapeHtml(`${family}: ${findings.length} finding${findings.length === 1 ? "" : "s"}`)}"><span>${escapeHtml(family)}</span><b>${findings.length}</b></span>`).join("");
  const length = Math.max(14, Math.round(group.risk / maxRisk * 100));
  const riskText = `${group.findings.length} finding${group.findings.length === 1 ? "" : "s"}`;
  const importCalls = route?.reachableDbCalls === undefined ? "not available in this snapshot" : String(route.reachableDbCalls);
  return `<details class="route-lane"><summary><span class="lane-toggle" aria-hidden="true">+</span><span class="lane-route">${escapeHtml(group.route)}</span><span class="lane-track" style="--lane-width:${length}%">${segments}</span><span class="lane-count">${riskText}</span></summary><div class="lane-details"><p>Lane length compares static risk across routes. It does not represent measured traffic.</p><p><strong>DB calls on invoked route code:</strong> ${route?.dbCalls ?? 0}. <strong>Calls in reachable imported files:</strong> ${escapeHtml(importCalls)} <span class="muted">(upper bound; not every call necessarily runs)</span></p><ul>${group.findings.map((finding) => `<li><strong>${escapeHtml(titleFor(finding))}</strong><span>${escapeHtml(finding.family)}</span><code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code></li>`).join("")}</ul></div></details>`;
}

function reviewGroups(findings: Finding[]): string {
  return (Object.keys(categories) as ReviewCategory[]).map((category) => {
    const group = findings.filter((finding) => categoryFor(finding.family) === category);
    if (!group.length) return "";
    return `<details class="review-group"><summary><span>${category}</span><span class="review-count">${group.length} to review</span></summary><ul>${group.map((finding) => `<li><strong>${escapeHtml(titleFor(finding))}</strong><span class="review-route">${escapeHtml(finding.route)}</span><small><code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code><span>${escapeHtml(confidenceLabel(finding))}</span></small></li>`).join("")}</ul></details>`;
  }).join("");
}

function budgetSection(statuses: RouteBudgetStatus[]): string {
  const increased = statuses.filter((status) => status.status === "increased");
  const routes = new Set(statuses.map((status) => status.route)).size;
  const summary = increased.length ? `${increased.length} route metric${increased.length === 1 ? "" : "s"} increased` : `${routes} routes tracked · no increases`;
  const rows = (increased.length ? increased : statuses.filter((status) => status.status === "recorded" || status.status === "improved")).slice(0, 30);
  const content = rows.length ? `<ul>${rows.map((status) => {
    const label = status.metric === "dbCalls" ? "DB calls on invoked path" : status.metric;
    const change = status.status === "increased" ? `increased to ${status.current} (ratchet ${status.budget})` : status.status === "recorded" ? `recorded at ${status.budget}` : `improved; ratchet now ${status.budget}`;
    return `<li><strong>${escapeHtml(status.route)}</strong><span>${escapeHtml(label)}</span><span>${escapeHtml(change)}</span></li>`;
  }).join("")}</ul>${increased.length === 0 ? `<p class="muted budget-explainer">First observed values become each route's ratchet. Improvements tighten it; increases never raise it automatically.</p>` : ""}${(increased.length > 30 || statuses.length > 30) ? `<p class="muted budget-explainer">Showing ${rows.length} of ${increased.length || statuses.length} entries.</p>` : ""}` : `<p class="muted budget-explainer">No route budgets have been recorded yet. The first report creates them from observed route values.</p>`;
  return `<details class="fold"><summary><span>Budgets</span><span class="fold-count">${escapeHtml(summary)}</span></summary>${content}</details>`;
}

function changesSection(diff: SnapshotDiff, waivers: Waiver[], today: string): string {
  const isCodeFinding = (finding: Finding) => finding.family !== "budgets-and-ci";
  const visible = (finding: Finding) => isCodeFinding(finding) && !isWaived(finding, waivers, today);
  const resolved = diff.resolved.filter(visible);
  const needsReview = diff.needsReview.filter(visible);
  const newFindings = diff.new.filter(visible);
  const oneLine = `${newFindings.length} new · ${resolved.length} resolved · ${needsReview.length} need review`;
  const list = (label: string, findings: Finding[]) => findings.length ? `<div class="change-group"><h3>${label}<span>${findings.length}</span></h3><ul>${findings.map((finding) => `<li><span>${escapeHtml(titleFor(finding))}</span><span>${escapeHtml(finding.route)}</span><code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code></li>`).join("")}</ul></div>` : "";
  const body = list("New", newFindings) + list("Resolved", resolved) + list("Needs review", needsReview);
  return `<details class="fold"><summary><span>Changes since last run</span><span class="fold-count">${escapeHtml(oneLine)}</span></summary>${body || `<p class="muted budget-explainer">Nothing changed in the finding set since the last run.</p>`}</details>`;
}

const dashboardCss = `
:root {
  color-scheme: light dark;
  font-family: "Aptos", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  font-feature-settings: "tnum" 1, "ss01" 1;
  --bg: #f3f1eb;
  --paper: #fffefa;
  --paper-2: #f8f6f0;
  --ink: #19231e;
  --muted: #647069;
  --line: #d9ded7;
  --accent: #ce512e;
  --accent-strong: #a93b20;
  --accent-soft: #f8e9e2;
  --gold: #93651d;
  --gold-soft: #f7efd9;
  --green: #356d53;
  --green-soft: #e7f1e8;
  --deep: #15231c;
  --deep-2: #203229;
  --chip: #eceee8;
  --shadow: 0 12px 32px rgba(28, 40, 32, .055);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 18px; }
body { margin: 0; background: var(--bg); color: var(--ink); line-height: 1.5; }
button, code { font: inherit; }
button, a, summary { -webkit-tap-highlight-color: transparent; }
a { color: inherit; }
.skip-link { position: fixed; z-index: 5; top: 10px; left: 10px; transform: translateY(-160%); padding: 9px 12px; color: #fff; background: var(--deep); border-radius: 7px; }
.skip-link:focus { transform: translateY(0); }
.hero { color: #f7f7f1; background: radial-gradient(ellipse at 86% 0%, rgba(74, 107, 83, .25), transparent 38%), var(--deep); }
.hero-inner, .shell { width: min(1160px, calc(100% - 48px)); margin: 0 auto; }
.hero-inner { padding: 25px 0 29px; }
.masthead { display: flex; justify-content: space-between; align-items: center; gap: 20px; }
.brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; font-size: 12px; font-weight: 800; letter-spacing: .14em; }
.brandmark { display: grid; place-items: center; width: 33px; height: 33px; border: 1px solid rgba(248, 249, 240, .35); border-radius: 9px; color: #ff9b72; font-size: 15px; letter-spacing: -.04em; }
.meta { display: flex; align-items: center; gap: 9px; color: #c3d0c6; font-size: 11px; }
.meta-chip { border: 1px solid rgba(227, 237, 225, .16); border-radius: 6px; padding: 5px 8px; }
.hero-copy { max-width: 790px; margin-top: 27px; }
.eyebrow { color: #ff9b72; font-size: 10px; font-weight: 750; letter-spacing: .13em; text-transform: uppercase; }
.hero h1 { margin: 7px 0 8px; font-size: clamp(30px, 4vw, 43px); line-height: 1.08; letter-spacing: -.045em; text-wrap: balance; }
.verdict { max-width: 720px; margin: 0; color: #f3f4ee; font-size: clamp(15px, 1.8vw, 18px); font-weight: 620; line-height: 1.45; text-wrap: pretty; }
.disclaimer { margin: 7px 0 0; color: #b4c1b8; font-size: 11px; }
.shell { padding: 0 0 42px; }
.report-nav { display: flex; gap: 22px; overflow-x: auto; margin: 0 0 19px; padding: 12px 1px 10px; border-bottom: 1px solid var(--line); }
.report-nav a { flex: none; color: var(--muted); font-size: 11px; font-weight: 650; text-decoration: none; }
.report-nav a:hover { color: var(--accent); }
.scale-banner { display: grid; grid-template-columns: 36px minmax(200px, 1fr) minmax(320px, 1.15fr); align-items: center; gap: 13px; margin: 0 0 18px; padding: 14px 16px; border: 1px solid #e6d5ad; border-left: 4px solid var(--gold); border-radius: 11px; background: var(--gold-soft); }
.scale-icon { display: grid; place-items: center; width: 31px; height: 31px; border: 1px solid currentColor; border-radius: 8px; color: var(--gold); font-size: 14px; font-weight: 800; }
.scale-copy h2 { margin: 0 0 3px; color: var(--ink); font-size: 13px; letter-spacing: -.01em; }
.scale-copy p { margin: 0; color: var(--muted); font-size: 11px; line-height: 1.45; }
.scale-command { min-width: 0; }
.scale-command code { display: block; flex: 1; min-width: 0; overflow: auto; max-width: 100%; padding: 8px 10px; border: 1px solid rgba(100, 86, 52, .13); border-radius: 7px; background: rgba(255, 255, 255, .7); color: var(--ink); font-size: 10px; line-height: 1.45; white-space: nowrap; }
.scale-command-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.scale-command button { flex: none; border: 1px solid rgba(100, 86, 52, .22); border-radius: 7px; background: transparent; color: var(--ink); padding: 6px 8px; font-size: 10px; font-weight: 700; cursor: pointer; }
.scale-help { margin: 4px 0 0; color: var(--muted); font-size: 9px; }
.score-strip { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0 0 20px; overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--paper); box-shadow: var(--shadow); }
.score { position: relative; display: grid; grid-template-columns: auto 1fr; align-content: center; align-items: baseline; column-gap: 11px; min-height: 92px; padding: 13px 19px; }
.score + .score { border-left: 1px solid var(--line); }
.score-label { grid-column: 1 / -1; color: var(--muted); font-size: 10px; font-weight: 750; letter-spacing: .09em; text-transform: uppercase; }
.score-number { grid-column: 1; grid-row: 2; font-size: 31px; line-height: 1.1; letter-spacing: -.05em; font-weight: 780; }
.score-help { grid-column: 2; grid-row: 2; color: var(--muted); font-size: 10px; }
.score.fix .score-number { color: var(--accent); }
.score.review .score-number { color: var(--gold); }
.score.resolved .score-number { color: var(--green); }
.tooltip { border-bottom: 1px dotted currentColor; cursor: help; text-decoration: none; }
.section { margin: 0 0 16px; padding: 20px 21px; border: 1px solid var(--line); border-radius: 13px; background: var(--paper); box-shadow: var(--shadow); }
.section-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin: 0 0 15px; }
.section h2 { margin: 0; font-size: 17px; line-height: 1.25; letter-spacing: -.025em; }
.section-description { max-width: 680px; margin: 5px 0 0; color: var(--muted); font-size: 11px; line-height: 1.5; }
.section-count { flex: none; color: var(--muted); font-size: 10px; font-weight: 700; text-align: right; }
.cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
.fix-card { display: flex; flex-direction: column; min-width: 0; padding: 15px; border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 9px; background: var(--paper-2); }
.fix-card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.priority, .confidence { display: inline-flex; align-items: center; width: fit-content; padding: 4px 7px; border-radius: 5px; font-size: 9px; font-weight: 750; }
.priority { background: var(--accent-soft); color: var(--accent-strong); letter-spacing: .06em; text-transform: uppercase; }
.confidence { border: 1px solid var(--line); background: var(--paper); color: var(--muted); }
.fix-card h3 { margin: 12px 0 4px; font-size: 14px; line-height: 1.35; letter-spacing: -.015em; }
.finding-route { overflow-wrap: anywhere; margin: 0; color: var(--accent-strong); font-size: 11px; font-weight: 650; }
.why { margin: 8px 0; color: var(--muted); font-size: 11px; line-height: 1.5; }
.location { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin: auto 0 10px; padding-top: 5px; color: var(--muted); font-size: 10px; }
.location code, .review-group code, .lane-details code, .change-group code { overflow-wrap: anywhere; }
.command-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-top: 9px; border-top: 1px solid var(--line); }
.command-row code { color: var(--ink); font-size: 10px; overflow-wrap: anywhere; }
.command-row button, .scale-command button { transition: background .16s ease, color .16s ease, transform .16s ease; }
.command-row button { flex: none; border: 1px solid var(--line); border-radius: 6px; background: var(--paper); color: var(--ink); padding: 6px 9px; font-size: 10px; font-weight: 700; cursor: pointer; }
.command-row button:hover, .scale-command button:hover { background: var(--deep); color: #fff; }
button:active { transform: translateY(1px); }
button:focus-visible, summary:focus-visible, a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
.empty-note { margin: 0; padding: 10px 12px; border-left: 3px solid var(--green); background: var(--paper-2); color: var(--muted); font-size: 11px; }
.routes { display: grid; }
.route-lane { border-top: 1px solid var(--line); }
.route-lane:last-child { border-bottom: 1px solid var(--line); }
.route-lane summary { display: grid; grid-template-columns: 20px minmax(190px, 1.05fr) minmax(200px, 2fr) 94px; align-items: center; gap: 11px; padding: 10px 2px; cursor: pointer; list-style: none; }
.route-lane summary::-webkit-details-marker, .fold summary::-webkit-details-marker, .review-group summary::-webkit-details-marker, .all-routes summary::-webkit-details-marker { display: none; }
.lane-toggle { display: grid; place-items: center; width: 17px; height: 17px; border: 1px solid var(--line); border-radius: 5px; color: var(--muted); font-size: 12px; line-height: 1; }
.route-lane[open] .lane-toggle { border-color: var(--accent); color: var(--accent); }
.route-lane[open] .lane-toggle::before { content: "−"; font-size: 12px; }
.route-lane[open] .lane-toggle { font-size: 0; }
.lane-route { min-width: 0; overflow-wrap: anywhere; color: var(--ink); font-size: 11px; font-weight: 650; }
.lane-track { display: flex; width: var(--lane-width); min-width: 96px; max-width: 100%; height: 25px; overflow: hidden; border: 1px solid var(--line); border-radius: 5px; background: var(--paper-2); transition: width .2s ease; }
.lane-segment { display: flex; min-width: 23px; align-items: center; justify-content: space-between; gap: 5px; overflow: hidden; padding: 0 6px; color: #253229; font-size: 9px; font-weight: 650; white-space: nowrap; }
.segment-0 { background: repeating-linear-gradient(135deg, #f1d3c3, #f1d3c3 5px, #e8c5b3 5px, #e8c5b3 10px); }
.segment-1 { background: repeating-linear-gradient(45deg, #dce8d9, #dce8d9 5px, #ccddca 5px, #ccddca 10px); }
.segment-2 { background: repeating-linear-gradient(135deg, #e8e2c9, #e8e2c9 5px, #ded7b8 5px, #ded7b8 10px); }
.segment-3 { background: repeating-linear-gradient(45deg, #d7e2e2, #d7e2e2 5px, #c8d8d8 5px, #c8d8d8 10px); }
.segment-4 { background: repeating-linear-gradient(135deg, #e2d9ce, #e2d9ce 5px, #d8cdc0 5px, #d8cdc0 10px); }
.lane-count { color: var(--muted); font-size: 10px; text-align: right; white-space: nowrap; }
.lane-details { padding: 2px 10px 13px 43px; color: var(--muted); font-size: 10px; }
.lane-details p { margin: 4px 0 8px; }
.lane-details ul { display: grid; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; }
.lane-details li { display: grid; grid-template-columns: minmax(190px, 1fr) 180px minmax(180px, 1.2fr); gap: 10px; padding: 7px 0; border-top: 1px solid var(--line); }
.lane-details li strong { color: var(--ink); }
.lane-details li span { color: var(--muted); }
.show-all { display: inline-flex; margin-top: 12px; color: var(--accent-strong); font-size: 11px; font-weight: 700; text-decoration: none; }
.show-all:hover { text-decoration: underline; }
.all-routes { margin-top: 5px; }
.all-routes > summary { display: inline-flex; padding: 8px 0; color: var(--accent-strong); font-size: 11px; font-weight: 700; cursor: pointer; list-style: none; }
.all-routes > summary:hover { text-decoration: underline; }
.empty-state { margin: 0; color: var(--muted); font-size: 11px; }
.review-groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.review-group { overflow: hidden; border: 1px solid var(--line); border-radius: 8px; background: var(--paper-2); }
.review-group summary { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 12px; color: var(--ink); font-size: 11px; font-weight: 700; cursor: pointer; list-style: none; }
.review-group summary::after { content: "+"; color: var(--accent); font-size: 15px; }
.review-group[open] summary::after { content: "−"; }
.review-count { margin-left: auto; color: var(--muted); font-size: 10px; font-weight: 500; }
.review-group ul { margin: 0; padding: 0 12px 5px; list-style: none; }
.review-group li { display: grid; gap: 3px; padding: 9px 0; border-top: 1px solid var(--line); font-size: 11px; }
.review-group li strong { line-height: 1.35; }
.review-route { overflow-wrap: anywhere; color: var(--muted); font-size: 10px; }
.review-group li small { display: flex; flex-wrap: wrap; gap: 8px; color: var(--muted); font-size: 9px; }
.fold { overflow: hidden; margin-top: 9px; border: 1px solid var(--line); border-radius: 9px; background: var(--paper); }
.fold > summary { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 12px 14px; color: var(--ink); font-size: 11px; font-weight: 750; cursor: pointer; list-style: none; }
.fold > summary::before { content: "+"; color: var(--accent); font-size: 15px; }
.fold[open] > summary::before { content: "−"; }
.fold-count { margin-left: auto; color: var(--muted); font-size: 10px; font-weight: 500; text-align: right; }
.fold > ul, .fold > p { margin: 0; padding: 11px 15px 13px; border-top: 1px solid var(--line); }
.fold ul { display: grid; gap: 6px; list-style: none; }
.fold li { display: grid; grid-template-columns: minmax(200px, 1fr) 180px minmax(190px, 1.2fr); gap: 10px; font-size: 10px; }
.budget-explainer { color: var(--muted); font-size: 10px; line-height: 1.5; }
.change-group { padding: 12px 15px; border-top: 1px solid var(--line); }
.change-group h3 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 8px; font-size: 11px; }
.change-group h3 span { color: var(--muted); font-size: 10px; font-weight: 500; }
.change-group ul { display: grid; gap: 7px; margin: 0; padding: 0; list-style: none; }
.change-group li { display: grid; grid-template-columns: minmax(200px, 1fr) minmax(150px, .8fr) minmax(180px, 1fr); gap: 10px; font-size: 10px; }
.change-group li > span:nth-child(2), .change-group code { color: var(--muted); }
.footer { display: flex; justify-content: space-between; gap: 12px; padding: 16px 2px 0; color: var(--muted); font-size: 10px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
@media (prefers-color-scheme: dark) {
  :root { color-scheme: dark; --bg: #101613; --paper: #171f1b; --paper-2: #1c2621; --ink: #f0f3ed; --muted: #a1aea5; --line: #303d35; --accent: #ff8965; --accent-strong: #ff9a78; --accent-soft: #39251f; --gold: #e9c476; --gold-soft: #302b1e; --green: #8bc6a0; --green-soft: #1e3125; --deep: #111a15; --deep-2: #1c2a21; --chip: #25312a; --shadow: 0 14px 34px rgba(0, 0, 0, .15); }
  .scale-banner { border-color: #594a2d; }
  .scale-command code { border-color: #534a36; background: #20251d; }
  .scale-command button { border-color: #62563a; }
  .lane-segment { color: #f4f3e9; }
  .segment-0 { background: repeating-linear-gradient(135deg, #684233, #684233 5px, #59392d 5px, #59392d 10px); }
  .segment-1 { background: repeating-linear-gradient(45deg, #365541, #365541 5px, #2e4838 5px, #2e4838 10px); }
  .segment-2 { background: repeating-linear-gradient(135deg, #625a38, #625a38 5px, #514c30 5px, #514c30 10px); }
  .segment-3 { background: repeating-linear-gradient(45deg, #345050, #345050 5px, #2b4141 5px, #2b4141 10px); }
  .segment-4 { background: repeating-linear-gradient(135deg, #5b4b3c, #5b4b3c 5px, #4d4135 5px, #4d4135 10px); }
}
@media (max-width: 820px) {
  .hero-inner, .shell { width: min(100% - 32px, 680px); }
  .scale-banner { grid-template-columns: 32px 1fr; }
  .scale-command { grid-column: 2; }
  .route-lane summary { grid-template-columns: 19px minmax(140px, 1fr) minmax(120px, 1.2fr) 78px; gap: 8px; }
  .lane-segment { font-size: 8px; padding: 0 4px; }
}
@media (max-width: 560px) {
  .hero-inner, .shell { width: calc(100% - 28px); }
  .hero-inner { padding: 18px 0 22px; }
  .masthead { align-items: flex-start; }
  .meta { flex-direction: column; align-items: flex-end; gap: 4px; }
  .hero-copy { margin-top: 23px; }
  .report-nav { gap: 17px; margin-bottom: 13px; }
  .scale-banner { grid-template-columns: 28px minmax(0, 1fr); gap: 9px; padding: 12px; }
  .scale-icon { width: 26px; height: 26px; }
  .scale-command { grid-column: 1 / -1; }
  .scale-command code { width: 100%; }
  .scale-command-row { align-items: stretch; flex-direction: column; }
  .scale-command button { align-self: flex-end; }
  .score-strip { grid-template-columns: 1fr; }
  .score { grid-template-columns: 55px 1fr; min-height: 68px; padding: 9px 13px; }
  .score + .score { border-top: 1px solid var(--line); border-left: 0; }
  .score-label { grid-column: 2; grid-row: 1; }
  .score-number { grid-column: 1; grid-row: 1 / 3; font-size: 26px; }
  .score-help { grid-column: 2; grid-row: 2; }
  .section { padding: 15px 13px; }
  .section-header { gap: 9px; }
  .section h2 { font-size: 16px; }
  .section-count { max-width: 115px; white-space: normal; }
  .cards, .review-groups { grid-template-columns: 1fr; }
  .route-lane summary { grid-template-columns: 18px minmax(0, 1fr) auto; gap: 7px; }
  .lane-route { grid-column: 2; }
  .lane-track { grid-column: 2 / 4; grid-row: 2; width: 100%; }
  .lane-count { grid-column: 3; grid-row: 1; }
  .lane-details { padding-left: 25px; }
  .lane-details li, .fold li, .change-group li { grid-template-columns: 1fr; gap: 3px; }
  .fold > summary { align-items: flex-start; }
  .fold-count { max-width: 60%; }
  .footer { flex-direction: column; gap: 4px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; animation-duration: .01ms !important; }
}
`;

export function renderDashboard(
  current: Snapshot,
  previous: Snapshot | null,
  diff: SnapshotDiff,
  config: ToolConfig | null,
  waivers: Waiver[] = [],
  budgetStatuses: RouteBudgetStatus[] = current.budgetStatuses ?? [],
  cliPath = "",
): string {
  const today = new Date().toISOString().slice(0, 10);
  const isOpen = (finding: Finding) => !isWaived(finding, waivers, today);
  const isCodeFinding = (finding: Finding) => finding.family !== "budgets-and-ci";
  const openFindings = current.findings.filter((finding) => isCodeFinding(finding) && isOpen(finding));
  const resolved = diff.resolved.filter((finding) => isCodeFinding(finding) && isOpen(finding));
  const needsReview = diff.needsReview.filter((finding) => isCodeFinding(finding) && isOpen(finding));
  const newFindings = diff.new.filter((finding) => isCodeFinding(finding) && isOpen(finding));
  const hasScale = Number.isFinite(config?.expectedUsers) && (config?.expectedUsers ?? 0) > 0 && Number.isFinite(config?.targetRps) && (config?.targetRps ?? 0) > 0;
  const fixNow = hasScale ? openFindings.filter((finding) => (finding.severity === "high" || finding.severity === "critical") && finding.confidence === "high") : [];
  const fixKeys = new Set(fixNow.map(findingId));
  const reviewFindings = [...openFindings.filter((finding) => !fixKeys.has(findingId(finding))), ...needsReview];
  const comparisonSentence = !previous ? "No previous run to compare." : newFindings.length ? `${newFindings.length} new since last run.` : "Nothing new since last run.";
  const sentence = `${fixNow.length} ${fixNow.length === 1 ? "issue" : "issues"} worth fixing now, ${reviewFindings.length} to review. ${comparisonSentence}`;
  const priorities = new Map(current.routes.map((route) => [route.route, route.priority]));
  const allRouteGroups = groupByRoute(openFindings, priorities);
  const topRoutes = allRouteGroups.slice(0, 10);
  const maxRisk = Math.max(1, ...topRoutes.map((group) => group.risk));
  const priorityCards = [...fixNow].sort((a, b) => {
    const score = (finding: Finding) => severityWeight(finding) * confidenceWeight(finding) * (priorities.get(finding.route) ?? 1);
    return score(b) - score(a) || a.route.localeCompare(b.route) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line;
  }).slice(0, 5);
  const countByCategory = (category: ReviewCategory) => reviewFindings.filter((finding) => categoryFor(finding.family) === category).length;
  const routePriority = new Map(current.routes.map((route) => [route.route, route]));
  const routeList = topRoutes.length ? topRoutes.map((group) => routeLane(group, maxRisk, routePriority.get(group.route))).join("") : `<p class="empty-state">No route has open findings in the implemented checks.</p>`;
  const fixes = priorityCards.length ? `<div class="cards">${priorityCards.map(findingCard).join("")}</div>` : `<p class="empty-note">${hasScale ? "No open finding currently meets the fix-first bar: high severity and high confidence." : "Severity is capped at medium until you set a scale target. The open findings are listed below for review."}</p>`;
  const reviewContent = reviewGroups(reviewFindings) || `<p class="empty-state">Nothing needs review.</p>`;
  const budgetContent = budgetSection(budgetStatuses);
  const changesContent = changesSection(diff, waivers, today);
  const scaleCommand = `node "${cliPath || "rushhour.js"}" config --expected-users 10000 --target-rps 100 --root .`;
  const generatedAt = new Date().toISOString().slice(0, 10);
  const routeDetails = allRouteGroups.length > 10 ? `<a class="show-all" href="#all-routes">Show all ${allRouteGroups.length} routes ↓</a><details id="all-routes" class="all-routes"><summary>All ${allRouteGroups.length} routes</summary>${allRouteGroups.map((group) => routeLane(group, maxRisk, routePriority.get(group.route))).join("")}</details>` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Static performance and scalability review generated by Rushhour.">
<title>${PRODUCT_NAME} · Performance review</title>
<style>${dashboardCss}</style>
</head>
<body>
<a class="skip-link" href="#main">Skip to report</a>
<header class="hero">
  <div class="hero-inner">
    <div class="masthead">
      <a class="brand" href="#main" aria-label="Rushhour report home"><span class="brandmark" aria-hidden="true">R</span><span>${PRODUCT_NAME}</span></a>
      <div class="meta"><span class="meta-chip">${escapeHtml(current.stack.framework)}${current.stack.orm !== "none" ? ` · ${escapeHtml(current.stack.orm)}` : ""}</span><span class="meta-chip">${current.routes.length} routes</span></div>
    </div>
    <div class="hero-copy">
      <div class="eyebrow">Performance &amp; scalability</div>
      <h1>Performance review</h1>
      <p class="verdict">${escapeHtml(sentence)}</p>
      <p class="disclaimer">Static code and config evidence only; no runtime timings were measured.</p>
    </div>
  </div>
</header>
<main id="main" class="shell">
  <nav class="report-nav" aria-label="Report sections"><a href="#summary">Summary</a><a href="#fix-first">Fix first</a><a href="#routes">Routes</a><a href="#review-later">Review later</a><a href="#changes">Changes</a></nav>
  ${!hasScale ? `<aside class="scale-banner" aria-labelledby="scale-title"><span class="scale-icon" aria-hidden="true">!</span><div class="scale-copy"><h2 id="scale-title">Set your scale target</h2><p>Severity stays capped at medium until expected users and peak requests per second are set.</p></div><div class="scale-command"><div class="scale-command-row"><code>${escapeHtml(scaleCommand)}</code><button type="button" data-copy="${escapeHtml(scaleCommand)}" aria-label="Copy scale configuration command">Copy command</button></div><p class="scale-help">Run from the app root; replace the example values with your expected peak scale.</p></div></aside>` : ""}
  <section id="summary" class="score-strip" aria-label="Issue summary">
    <article class="score fix"><span class="score-label"><abbr class="tooltip" tabindex="0" title="High severity and high confidence findings only.">Fix now</abbr></span><strong class="score-number">${fixNow.length}</strong><span class="score-help">High severity · high confidence</span></article>
    <article class="score review"><span class="score-label"><abbr class="tooltip" tabindex="0" title="All other open findings, plus changed evidence that needs another look.">Review</abbr></span><strong class="score-number">${reviewFindings.length}</strong><span class="score-help">Other open items · changed evidence</span></article>
    <article class="score resolved"><span class="score-label"><abbr class="tooltip" tabindex="0" title="A finding disappeared while its source file stayed unchanged.">Resolved</abbr></span><strong class="score-number">${resolved.length}</strong><span class="score-help">Since the last run</span></article>
  </section>
  <section id="fix-first" class="section">
    <div class="section-header"><div><h2>Fix first</h2><p class="section-description">Up to five high-confidence findings, ranked by severity and route importance.</p></div><span class="section-count">${Math.min(5, fixNow.length)} of ${fixNow.length}</span></div>
    ${fixes}
  </section>
  <section id="routes" class="section">
    <div class="section-header"><div><h2>Routes</h2><p class="section-description">Longer lanes mean higher relative static risk. Labeled segments show finding types; expand a route for source locations.</p></div><span class="section-count">Top ${Math.min(10, allRouteGroups.length)} · ${allRouteGroups.length} total</span></div>
    <div class="routes">${routeList}</div>${routeDetails}
  </section>
  <section id="review-later" class="section">
    <div class="section-header"><div><h2>Review later</h2><p class="section-description">Open findings grouped by area. Expand a group to see routes and exact source lines.</p></div><span class="section-count">${reviewFindings.length} items</span></div>
    <div class="review-groups">${reviewContent}</div>
  </section>
  <section id="changes" class="section changes-section">
    <div class="section-header"><div><h2>Run history</h2><p class="section-description">Each item is counted once as new, resolved, or needing review.</p></div></div>
    ${budgetContent}${changesContent}
  </section>
  <footer class="footer"><span>${PRODUCT_NAME} · generated ${escapeHtml(generatedAt)}</span><span>${openFindings.length} open code findings</span></footer>
</main>
<script>
document.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-copy]");
  if (!button) return;
  const value = button.getAttribute("data-copy") || "";
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const field = document.createElement("textarea");
    field.value = value; field.style.position = "fixed"; field.style.opacity = "0";
    document.body.appendChild(field); field.select(); document.execCommand("copy"); field.remove();
  }
  const label = button.textContent; button.textContent = "Copied";
  setTimeout(() => { button.textContent = label; }, 1200);
});
</script>
</body>
</html>`;
}
