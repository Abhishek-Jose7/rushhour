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
  return `<article class="fix-card"><div class="fix-card-head"><span class="priority">Fix now</span><span class="confidence" title="Confidence describes how directly the source pattern supports this finding">${escapeHtml(confidenceLabel(finding))}</span></div><h3>${escapeHtml(titleFor(finding))}</h3><p class="route">${escapeHtml(route)}</p><p class="why">${escapeHtml(why)}.</p><p class="location"><code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code><span>${escapeHtml(finding.evidenceLevel)} evidence</span></p><div class="command-row"><code>${escapeHtml(command)}</code><button type="button" data-copy="${escapeHtml(command)}" aria-label="Copy ${escapeHtml(command)}">Copy command</button></div></article>`;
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
  const segments = [...familyGroups.entries()].map(([family, findings], familyIndex) => {
    const weight = findings.reduce((sum, finding) => sum + severityWeight(finding) * confidenceWeight(finding), 0);
    return `<span class="lane-segment segment-${familyIndex % 5}" style="flex-grow:${weight}" title="${escapeHtml(`${family}: ${findings.length} finding${findings.length === 1 ? "" : "s"}`)}"><span>${escapeHtml(family)}</span><b>${findings.length}</b></span>`;
  }).join("");
  const length = Math.max(14, Math.round(group.risk / maxRisk * 100));
  const riskText = `${group.findings.length} finding${group.findings.length === 1 ? "" : "s"}`;
  const importCalls = route?.reachableDbCalls === undefined ? "not available in this snapshot" : String(route.reachableDbCalls);
  return `<details class="route-lane"><summary><span class="lane-route">${escapeHtml(group.route)}</span><span class="lane-track" style="width:${length}%">${segments}</span><span class="lane-risk">${riskText}</span></summary><div class="lane-details"><p>Relative lane length reflects static finding severity, confidence and route importance; it is not measured traffic.</p><p><strong>Database calls on the route's invoked code path:</strong> ${route?.dbCalls ?? 0}. <strong>Calls in reachable imported files:</strong> ${escapeHtml(importCalls)} (an upper bound, not proof every call runs).</p><ul>${group.findings.map((finding) => `<li><strong>${escapeHtml(titleFor(finding))}</strong> · ${escapeHtml(finding.family)} · <code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code></li>`).join("")}</ul></div></details>`;
}

function reviewGroups(findings: Finding[]): string {
  return (Object.keys(categories) as ReviewCategory[]).map((category) => {
    const group = findings.filter((finding) => categoryFor(finding.family) === category);
    if (!group.length) return "";
    return `<details class="review-group"><summary>${category} <span>${group.length} to review</span></summary><ul>${group.map((finding) => `<li><strong>${escapeHtml(titleFor(finding))}</strong><span>${escapeHtml(finding.route)}</span><small><code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code> · ${escapeHtml(confidenceLabel(finding))}</small></li>`).join("")}</ul></details>`;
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
    return `<li><strong>${escapeHtml(status.route)}</strong> · ${escapeHtml(label)} · ${escapeHtml(change)}</li>`;
  }).join("")}</ul>${increased.length === 0 ? `<p class="muted">First observed values become each route's ratchet. Improvements tighten the ratchet; increases are shown here and never raise it automatically.</p>` : ""}${(increased.length > 30 || statuses.length > 30) ? `<p class="muted">Showing ${rows.length} of ${increased.length || statuses.length} entries.</p>` : ""}` : `<p class="muted">No route budgets have been recorded yet. The first report creates them from observed route values.</p>`;
  return `<details class="fold"><summary><span>Budgets</span><span class="fold-count">${escapeHtml(summary)}</span></summary>${content}</details>`;
}

function changesSection(diff: SnapshotDiff, waivers: Waiver[], today: string): string {
  const isCodeFinding = (finding: Finding) => finding.family !== "budgets-and-ci";
  const resolved = diff.resolved.filter((finding) => isCodeFinding(finding) && !isWaived(finding, waivers, today));
  const needsReview = diff.needsReview.filter((finding) => isCodeFinding(finding) && !isWaived(finding, waivers, today));
  const newFindings = diff.new.filter((finding) => isCodeFinding(finding) && !isWaived(finding, waivers, today));
  const oneLine = `${newFindings.length} new · ${resolved.length} resolved · ${needsReview.length} need review`;
  const list = (label: string, findings: Finding[]) => findings.length ? `<div class="change-group"><h3>${label} <span>${findings.length}</span></h3><ul>${findings.map((finding) => `<li>${escapeHtml(titleFor(finding))} · ${escapeHtml(finding.route)} · <code>${escapeHtml(finding.evidence.file)}:${finding.evidence.line}</code></li>`).join("")}</ul></div>` : "";
  const body = list("New", newFindings) + list("Resolved", resolved) + list("Needs review", needsReview);
  return `<details class="fold"><summary><span>Changes since last run</span><span class="fold-count">${escapeHtml(oneLine)}</span></summary>${body || `<p class="muted">Nothing changed in the finding set since the last run.</p>`}</details>`;
}

export function renderDashboard(current: Snapshot, previous: Snapshot | null, diff: SnapshotDiff, config: ToolConfig | null, waivers: Waiver[] = [], budgetStatuses: RouteBudgetStatus[] = current.budgetStatuses ?? []): string {
  const today = new Date().toISOString().slice(0, 10);
  const isOpen = (finding: Finding) => !isWaived(finding, waivers, today);
  const isCodeFinding = (finding: Finding) => finding.family !== "budgets-and-ci";
  const openFindings = current.findings.filter((finding) => isCodeFinding(finding) && isOpen(finding));
  const previousFindings = previous?.findings.filter((finding) => isCodeFinding(finding) && isOpen(finding)) ?? [];
  const resolved = diff.resolved.filter(isOpen);
  const needsReview = diff.needsReview.filter(isOpen);
  const newFindings = diff.new.filter(isOpen);
  const fixNow = openFindings.filter((finding) => finding.severity === "high" || finding.severity === "critical").filter((finding) => finding.confidence === "high");
  const fixKeys = new Set(fixNow.map(findingId));
  const reviewFindings = [...openFindings.filter((finding) => !fixKeys.has(findingId(finding))), ...needsReview];
  const comparisonSentence = !previous ? "No previous run to compare." : newFindings.length ? `${newFindings.length} new since last run.` : "Nothing new since last run.";
  const sentence = `${fixNow.length} ${fixNow.length === 1 ? "issue" : "issues"} worth fixing now, ${reviewFindings.length} to review. ${comparisonSentence}`;
  const hasScale = Number.isFinite(config?.expectedUsers) && (config?.expectedUsers ?? 0) > 0 && Number.isFinite(config?.targetRps) && (config?.targetRps ?? 0) > 0;
  const allRouteGroups = groupByRoute(openFindings, new Map(current.routes.map((route) => [route.route, route.priority])));
  const topRoutes = allRouteGroups.slice(0, 10);
  const maxRisk = Math.max(1, ...topRoutes.map((group) => group.risk));
  const priorities = new Map(current.routes.map((route) => [route.route, route.priority]));
  const priorityCards = fixNow.sort((a, b) => {
    const score = (finding: Finding) => severityWeight(finding) * confidenceWeight(finding) * (priorities.get(finding.route) ?? 1);
    return score(b) - score(a) || a.route.localeCompare(b.route) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line;
  }).slice(0, 5);
  const countByCategory = (category: ReviewCategory) => reviewFindings.filter((finding) => categoryFor(finding.family) === category).length;
  const remainingRoutes = allRouteGroups.slice(10);
  const routePriority = new Map(current.routes.map((route) => [route.route, route]));
  const routeList = topRoutes.length ? topRoutes.map((group) => routeLane(group, maxRisk, routePriority.get(group.route))).join("") : `<p class="empty-state">No route has open findings in the implemented checks.</p>`;
  const fixes = priorityCards.length ? priorityCards.map(findingCard).join("") : `<p class="empty-state">No open finding currently meets the fix-first bar: high severity and high confidence.</p>`;
  const reviewContent = reviewGroups(reviewFindings) || `<p class="empty-state">Nothing needs review.</p>`;
  const budgetContent = budgetSection(budgetStatuses);
  const changesContent = changesSection(diff, waivers, today);
  const configCommand = `node "<skill-root>/scripts/dist/rushhour.js" config --expected-users 10000 --target-rps 100 --root "<app-repo>"`;
  const generatedAt = new Date().toISOString().slice(0, 10);
  const familyTotal = openFindings.length;
  const routeDetails = allRouteGroups.length ? `<a class="show-all" href="#all-routes">Show all ${allRouteGroups.length} routes</a><details id="all-routes" class="all-routes"><summary>All ${allRouteGroups.length} routes</summary>${allRouteGroups.map((group) => routeLane(group, maxRisk, routePriority.get(group.route))).join("")}</details>` : "";

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>${PRODUCT_NAME} · report</title>
<style>
:root{color-scheme:light dark;font-family:Inter,"Segoe UI",Arial,sans-serif;font-synthesis:none;text-rendering:optimizeLegibility;--bg:#f2f4f1;--paper:#fff;--ink:#1c2925;--muted:#66736f;--line:#dce4df;--deep:#102a25;--deep2:#19493f;--accent:#087d6d;--accent-soft:#dff3eb;--warning:#a3442e;--warning-soft:#fff0e8;--gold:#8e6419;--gold-soft:#fff6dd;--chip:#e9efeb;--shadow:0 8px 28px #102a2510}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink)}button,code{font:inherit}.hero{background:linear-gradient(115deg,var(--deep),var(--deep2));color:#f6fbf8;padding:30px max(20px,calc((100vw - 1080px)/2)) 27px}.hero-top{display:flex;align-items:center;justify-content:space-between;gap:14px}.brand{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.logo{width:32px;height:32px;display:grid;place-items:center;border:1px solid #78b4a4;border-radius:10px;color:#b8ecda;font-size:19px}.meta{font-size:11px;color:#c1d7ce}.hero h1{font-size:clamp(27px,4vw,43px);letter-spacing:-.04em;line-height:1.05;margin:22px 0 8px}.hero .verdict{font-size:17px;font-weight:650;line-height:1.45;max-width:850px;margin:0}.disclaimer{font-size:11px;color:#c1d7ce;margin:7px 0 0}.shell{max-width:1080px;margin:auto;padding:22px 20px 48px}.scale-banner{background:var(--gold-soft);border:1px solid #e6cf8a;border-left:5px solid var(--gold);border-radius:12px;padding:15px 17px;margin-bottom:14px}.scale-banner h2{font-size:14px;margin:0 0 5px}.scale-banner p{font-size:12px;line-height:1.5;margin:0 0 8px}.scale-banner code{display:block;overflow:auto;padding:9px;border-radius:7px;background:var(--paper);font-size:11px}.scale-banner small{display:block;color:var(--muted);font-size:10px;margin-top:6px}.score-strip{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.score{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:16px 18px;box-shadow:var(--shadow)}.score-label{display:flex;gap:7px;align-items:center;color:var(--muted);font-size:11px;font-weight:750;text-transform:uppercase;letter-spacing:.06em}.score-number{display:block;font-size:35px;line-height:1.15;letter-spacing:-.05em;font-weight:780;margin:6px 0 2px}.score-help{display:block;color:var(--muted);font-size:10px}.score.fix .score-number{color:var(--warning)}.score.review .score-number{color:var(--gold)}.score.resolved .score-number{color:var(--accent)}.section{background:var(--paper);border:1px solid var(--line);border-radius:15px;margin-top:14px;padding:18px 20px;box-shadow:var(--shadow)}.section-header{display:flex;justify-content:space-between;align-items:flex-start;gap:15px;margin-bottom:13px}.section h2{margin:0;font-size:17px;letter-spacing:-.02em}.section-description{font-size:11px;color:var(--muted);line-height:1.5;margin:5px 0 0}.section-count{font-size:11px;font-weight:700;color:var(--muted);white-space:nowrap}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.fix-card{border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}.fix-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.priority,.confidence{font-size:9px;font-weight:750;border-radius:99px;padding:5px 8px}.priority{background:var(--warning-soft);color:var(--warning);text-transform:uppercase;letter-spacing:.06em}.confidence{background:var(--accent-soft);color:var(--accent)}.fix-card h3{font-size:14px;line-height:1.35;margin:11px 0 4px}.route{font-size:12px;font-weight:650;color:var(--accent);margin:0;overflow-wrap:anywhere}.why{font-size:11px;color:var(--muted);line-height:1.5;margin:8px 0}.location{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:10px;color:var(--muted);margin:9px 0}.location code,.review-group code,.lane-details code,.change-group code{overflow-wrap:anywhere}.command-row{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding-top:9px}.command-row code{font-size:10px;color:var(--ink);overflow-wrap:anywhere}.command-row button{border:1px solid var(--line);background:var(--chip);color:var(--ink);font-size:10px;font-weight:700;border-radius:7px;padding:6px 8px;cursor:pointer;flex:none}.command-row button:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #18a98c;outline-offset:2px}.routes{display:grid;gap:6px}.route-lane{border-bottom:1px solid var(--line)}.route-lane:last-child{border-bottom:0}.route-lane summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:minmax(150px,1.2fr) minmax(130px,3fr) 82px;align-items:center;gap:13px;padding:9px 0}.route-lane summary::-webkit-details-marker{display:none}.route-lane summary::before{content:"+";grid-column:1;grid-row:1;position:absolute;color:var(--muted);font-size:12px;margin-left:-13px}.lane-route{font-size:11px;font-weight:650;overflow-wrap:anywhere}.lane-track{height:24px;max-width:100%;min-width:20%;display:flex;overflow:hidden;border-radius:6px;background:var(--chip);border:1px solid var(--line)}.lane-segment{min-width:22px;display:flex;align-items:center;justify-content:space-between;gap:5px;padding:0 6px;font-size:9px;font-weight:650;overflow:hidden;white-space:nowrap}.segment-0{background:repeating-linear-gradient(135deg,#d5eee4,#d5eee4 5px,#c4e3d6 5px,#c4e3d6 10px)}.segment-1{background:repeating-linear-gradient(45deg,#f5e5bd,#f5e5bd 5px,#edd8a4 5px,#edd8a4 10px)}.segment-2{background:repeating-linear-gradient(135deg,#f2d3c8,#f2d3c8 5px,#eec4b7 5px,#eec4b7 10px)}.segment-3{background:repeating-linear-gradient(45deg,#d9d8f0,#d9d8f0 5px,#cac9e8 5px,#cac9e8 10px)}.segment-4{background:repeating-linear-gradient(135deg,#d9e3ed,#d9e3ed 5px,#cbd9e6 5px,#cbd9e6 10px)}.lane-risk{font-size:10px;color:var(--muted);text-align:right}.lane-details{padding:2px 10px 11px 14px;font-size:10px;color:var(--muted)}.lane-details p{margin:5px 0}.lane-details ul{margin:7px 0 0;padding-left:17px}.lane-details li{margin:4px 0}.show-all{display:inline-block;margin-top:10px;color:var(--accent);font-size:11px;font-weight:700;text-decoration:none}.all-routes{margin-top:10px}.all-routes summary,.fold summary,.review-group summary{list-style:none;cursor:pointer}.all-routes summary::-webkit-details-marker,.fold summary::-webkit-details-marker,.review-group summary::-webkit-details-marker{display:none}.all-routes>summary{color:var(--accent);font-size:11px;font-weight:700;padding:9px 0}.empty-state{color:var(--muted);font-size:12px;background:var(--bg);border-radius:9px;padding:13px;margin:0}.fold{border:1px solid var(--line);border-radius:11px;margin-top:9px;overflow:hidden}.fold>summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:var(--paper);cursor:pointer;font-size:12px;font-weight:750}.fold>summary::before{content:"+";color:var(--accent);font-size:15px;margin-right:2px}.fold[open]>summary::before{content:"−"}.fold-count{font-size:10px;font-weight:500;color:var(--muted);text-align:right}.fold>ul,.fold>p,.change-group{margin:0;padding:12px 15px;border-top:1px solid var(--line)}.fold ul{list-style:none}.fold li{font-size:11px;line-height:1.5;margin:5px 0}.muted{color:var(--muted);font-size:10px;line-height:1.5}.review-group{border-top:1px solid var(--line)}.review-group summary{display:flex;justify-content:space-between;gap:12px;padding:11px 14px;font-size:11px;font-weight:700}.review-group summary span{color:var(--muted);font-weight:500}.review-group ul{padding:0 15px 10px 27px;margin:0;list-style:none}.review-group li{display:grid;gap:3px;padding:8px 0;border-top:1px solid var(--line);font-size:11px}.review-group li span,.review-group small{color:var(--muted);font-size:10px}.change-group h3{font-size:11px;margin:0 0 6px}.change-group h3 span{font-weight:500;color:var(--muted)}.change-group ul{padding:0 0 0 17px;margin:0}.change-group li{margin:5px 0}.footer{display:flex;justify-content:space-between;gap:12px;color:var(--muted);font-size:10px;padding:15px 2px}.tooltip{border-bottom:1px dotted currentColor;cursor:help;text-decoration:none}abbr{text-decoration:none}.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(prefers-color-scheme:dark){:root{--bg:#111916;--paper:#18221e;--ink:#e5ede8;--muted:#9aaba2;--line:#34433b;--deep:#0c211d;--deep2:#173d34;--accent:#69c7a5;--accent-soft:#203b31;--warning:#ff9a79;--warning-soft:#442b25;--gold:#e6c577;--gold-soft:#38321f;--chip:#26332d;--shadow:0 8px 28px #0003}.segment-0{background:repeating-linear-gradient(135deg,#285746,#285746 5px,#214c3d 5px,#214c3d 10px)}.segment-1{background:repeating-linear-gradient(45deg,#594a28,#594a28 5px,#4c4023 5px,#4c4023 10px)}.segment-2{background:repeating-linear-gradient(135deg,#59382e,#59382e 5px,#4c3028 5px,#4c3028 10px)}.segment-3{background:repeating-linear-gradient(45deg,#393854,#393854 5px,#302f48 5px,#302f48 10px)}.segment-4{background:repeating-linear-gradient(135deg,#324653,#324653 5px,#2b3d49 5px,#2b3d49 10px)}.scale-banner{border-color:#6d5a2b}}
@media(max-width:760px){.shell{padding:15px 12px 34px}.hero{padding:22px 16px}.cards{grid-template-columns:1fr}.route-lane summary{grid-template-columns:minmax(100px,1fr) minmax(90px,2fr) 65px;gap:8px}.lane-segment{font-size:8px;padding:0 4px}.section{padding:15px}.score{padding:13px}.score-number{font-size:30px}}@media(max-width:430px){.score-strip{gap:7px}.score{padding:11px}.score-number{font-size:26px}.score-label{font-size:9px}.score-help{font-size:9px}.route-lane summary{grid-template-columns:1fr 72px;gap:5px}.lane-route{grid-column:1}.lane-track{grid-column:1;grid-row:2;width:100%!important}.lane-risk{grid-column:2;grid-row:1/3}.hero-top{align-items:flex-start}.meta{text-align:right}.fold>summary{align-items:flex-start;flex-direction:column;gap:4px}.fold-count{text-align:left}}
.route-lane summary{position:relative;padding-left:14px}.route-lane summary::before{left:0;grid-column:auto;grid-row:auto;margin-left:0}.route-lane[open]>summary::before{content:"−"}
</style></head><body>
<header class="hero"><div class="hero-top"><div class="brand"><span class="logo" aria-hidden="true">↗</span>${PRODUCT_NAME}</div><div class="meta">${escapeHtml(current.stack.framework)}${current.stack.orm !== "none" ? ` · ${escapeHtml(current.stack.orm)}` : ""} · ${current.routes.length} routes</div></div><h1>Performance review</h1><p class="verdict">${escapeHtml(sentence)}</p><p class="disclaimer">Static code and config evidence only; no runtime timings were measured.</p></header>
<main class="shell">${!hasScale ? `<section class="scale-banner"><h2>Set your scale target to tune severity</h2><p>Enter expected users and peak requests per second. Until both are set, findings are capped at medium severity.</p><code>${escapeHtml(configCommand)}</code><small>Replace 10000 and 100 with your actual expected-user and peak-RPS targets; set the app path for --root.</small></section>` : ""}
<section class="score-strip" aria-label="Issue summary"><article class="score fix"><span class="score-label"><abbr class="tooltip" tabindex="0" title="Only high-severity, high-confidence findings that passed the configured scale gate.">Fix now</abbr></span><strong class="score-number">${fixNow.length}</strong><span class="score-help">High severity + high confidence</span></article><article class="score review"><span class="score-label"><abbr class="tooltip" tabindex="0" title="All other open findings, plus findings whose source changed and needs another look.">Review</abbr></span><strong class="score-number">${reviewFindings.length}</strong><span class="score-help">Other open items + changed evidence</span></article><article class="score resolved"><span class="score-label"><abbr class="tooltip" tabindex="0" title="A finding disappeared while its source file stayed unchanged.">Resolved</abbr></span><strong class="score-number">${resolved.length}</strong><span class="score-help">Since the last run</span></article></section>
<section class="section"><div class="section-header"><div><h2>Fix first</h2><p class="section-description">The strongest actionable findings, ranked by severity, confidence and route importance.</p></div><span class="section-count">${Math.min(5, fixNow.length)} of ${fixNow.length}</span></div><div class="cards">${fixes}</div></section>
<section class="section"><div class="section-header"><div><h2>Routes</h2><p class="section-description">Lane length shows relative static risk. Each labeled segment is a finding family; expand a lane for file locations.</p></div><span class="section-count">Top ${Math.min(10, allRouteGroups.length)} · ${allRouteGroups.length} total</span></div><div class="routes">${routeList}</div>${routeDetails}</section>
<section class="section"><div class="section-header"><div><h2>Review later</h2><p class="section-description">Open findings that need confirmation or are lower priority.</p></div><span class="section-count">${reviewFindings.length} items · ${countByCategory("Database")} DB · ${countByCategory("Requests")} requests · ${countByCategory("Rendering")} rendering · ${countByCategory("AI")} AI</span></div>${reviewContent}</section>
${budgetContent}${changesContent}<footer class="footer"><span>${PRODUCT_NAME} · generated ${escapeHtml(generatedAt)}</span><span>${familyTotal} open code findings</span></footer></main>
<script>document.addEventListener("click",async(event)=>{const button=event.target.closest("button[data-copy]");if(!button)return;const value=button.getAttribute("data-copy")||"";try{await navigator.clipboard.writeText(value)}catch{const field=document.createElement("textarea");field.value=value;field.style.position="fixed";field.style.opacity="0";document.body.appendChild(field);field.select();document.execCommand("copy");field.remove()}const original=button.textContent;button.textContent="Copied";setTimeout(()=>button.textContent=original,1200)});</script></body></html>`;
}
