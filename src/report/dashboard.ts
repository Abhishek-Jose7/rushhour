import type { Finding } from "../rules/types.js";
import type { RouteBudgetStatus, Snapshot, SnapshotDiff, ToolConfig, Waiver } from "../state/state.js";
import { PRODUCT_NAME } from "../product.js";
import { groupFindingsIntoIssues, type FindingIssue } from "./issues.js";
import { PLAIN_LANGUAGE_RULES, placeNameFromRoute, type PlaceLabels, type PlainLanguageGroup } from "./plain-language.js";

const groupNames: PlainLanguageGroup[] = ["Slow pages", "Heavy database use", "Could break under load", "AI features"];
const databaseFamilies = new Set(["n-plus-one", "unbounded-query", "over-fetching", "missing-fk-index", "offset-pagination-large", "expensive-joins", "missing-bulk-ops", "unnecessary-count", "unbounded-history"]);
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function isWaived(finding: Finding, waivers: Waiver[], today: string): boolean {
  return waivers.some((waiver) => waiver.family === finding.family && (!waiver.route || waiver.route === finding.route)
    && /^\d{4}-\d{2}-\d{2}$/.test(waiver.expires) && waiver.expires >= today && waiver.reason.trim());
}

function copyFor(issue: FindingIssue) {
  return PLAIN_LANGUAGE_RULES[issue.family] ?? {
    title: "May make this part of your app slower",
    whatUsersFeel: "Your app may take longer to respond as it gets busier.",
    howToFix: "Review the technical details with your developer or coding assistant.",
    group: "Could break under load" as const,
  };
}

function titleFor(issue: FindingIssue): string {
  return issue.place + ": " + copyFor(issue).title;
}

function howSure(finding: Finding): string {
  if (finding.confidence === "high") return "Very sure";
  if (finding.confidence === "medium") return "Fairly sure";
  return "Needs another look";
}

function databaseCount(issue: FindingIssue): string {
  const count = issue.locations.length;
  if (databaseFamilies.has(issue.family)) return count + " database " + (count === 1 ? "request" : "requests");
  return count + " " + (count === 1 ? "place to check" : "places to check");
}

function technicalDetails(issue: FindingIssue): string {
  const locations = issue.locations.map((finding) => {
    const route = escapeHtml(finding.route);
    const file = escapeHtml(finding.evidence.file);
    const rule = escapeHtml(finding.ruleId);
    const message = escapeHtml(finding.message);
    const line = finding.evidence.line;
    return "<li><strong>" + file + ":" + line + "</strong><span>" + route + "</span><code>" + rule + "</code><p>" + message + "</p></li>";
  }).join("");
  return "<details class=\"technical\"><summary>Technical details</summary><p>Issue ID: <code>" + escapeHtml(issue.id) + "</code></p><ul>" + locations + "</ul></details>";
}

function issueCard(issue: FindingIssue, prominent: boolean): string {
  const rule = copyFor(issue);
  const where = issue.place;
  const title = titleFor(issue);
  const locationCount = databaseCount(issue);
  const certainty = howSure(issue.representative);
  return "<article class=\"issue-card" + (prominent ? " prominent" : "") + "\">"
    + "<div class=\"issue-topline\"><span class=\"place\">" + escapeHtml(where) + "</span><span class=\"certainty\"><span aria-hidden=\"true\">" + (certainty === "Very sure" ? "●" : certainty === "Fairly sure" ? "◐" : "○") + "</span> How sure we are: " + escapeHtml(certainty) + "</span></div>"
    + "<h3>" + escapeHtml(title) + "</h3>"
    + "<p class=\"feeling\">" + escapeHtml(rule.whatUsersFeel) + "</p>"
    + "<p class=\"fix-hint\"><strong>How to fix:</strong> " + escapeHtml(rule.howToFix) + "</p>"
    + "<p class=\"location-count\">" + escapeHtml(locationCount) + "</p>"
    + technicalDetails(issue)
    + "</article>";
}

function importance(issue: FindingIssue, priorities: Map<string, number>): number {
  const finding = issue.representative;
  const severity = finding.severity === "critical" ? 4 : finding.severity === "high" ? 3 : finding.severity === "medium" ? 2 : 1;
  const confidence = finding.confidence === "high" ? 3 : finding.confidence === "medium" ? 2 : 1;
  const routeNames = [...finding.route.matchAll(/\/(?:[^, )]+)/g)].map((match) => match[0]);
  const routeImportance = priorities.get(finding.route) ?? Math.max(1, ...routeNames.map((name) => priorities.get(name) ?? 1));
  return severity * confidence * routeImportance;
}

function groupFor(issue: FindingIssue): PlainLanguageGroup {
  return copyFor(issue).group;
}

function filterOpen(findings: Finding[], waivers: Waiver[], today: string, labels: PlaceLabels): FindingIssue[] {
  return groupFindingsIntoIssues(findings.filter((finding) => finding.family !== "budgets-and-ci" && !isWaived(finding, waivers, today)), labels);
}

function simpleChangeItems(findings: Finding[], labels: PlaceLabels, mark: string): string {
  if (!findings.length) return "<p class=\"quiet\">None this time.</p>";
  const issues = groupFindingsIntoIssues(findings, labels);
  return "<ul class=\"change-list\">" + issues.map((issue) => "<li><span class=\"change-mark\" aria-hidden=\"true\">" + mark + "</span><span><strong>" + escapeHtml(titleFor(issue)) + "</strong><small>" + escapeHtml(copyFor(issue).whatUsersFeel) + "</small></span></li>").join("") + "</ul>";
}

function comparisonSection(current: FindingIssue[], previous: FindingIssue[], diff: SnapshotDiff, labels: PlaceLabels, hasPrevious: boolean, previousDiff?: SnapshotDiff): string {
  if (!hasPrevious) {
    return "<section class=\"section comparison\"><div class=\"section-heading\"><div><p class=\"kicker\">Your progress</p><h2>Now</h2></div><p class=\"comparison-number\"><strong>" + current.length + "</strong><span>things to look at</span></p></div><p class=\"first-run\">Run again after fixing something to see what changed.</p></section>";
  }
  const nowFixed = diff.resolved.length;
  const nowNew = diff.new.length;
  const lastFixed = previousDiff?.resolved.length ?? 0;
  const lastNew = previousDiff?.new.length ?? 0;
  const card = (label: string, count: number, fixed: number, fresh: number, currentCard: boolean) =>
    "<article class=\"comparison-card" + (currentCard ? " current" : "") + "\"><p class=\"comparison-label\">" + label + "</p><p class=\"comparison-number\"><strong>" + count + "</strong><span>things to look at</span></p><div class=\"mini-counts\"><span><b>" + fixed + "</b> fixed</span><span><b>" + fresh + "</b> new</span></div></article>";
  return "<section class=\"section comparison\"><div class=\"section-heading\"><div><p class=\"kicker\">Your progress</p><h2>Before and now</h2></div></div><div class=\"comparison-grid\">"
    + card("Last check", previous.length, lastFixed, lastNew, false)
    + card("Now", current.length, nowFixed, nowNew, true)
    + "</div><div class=\"change-columns\"><div><h3><span aria-hidden=\"true\">✓</span> What got better</h3>" + simpleChangeItems(diff.resolved, labels, "✓") + "</div><div><h3><span aria-hidden=\"true\">+</span> What got worse</h3>" + simpleChangeItems(diff.new, labels, "+") + "</div></div></section>";
}

function hiddenIssues(issues: FindingIssue[]): string {
  if (!issues.length) return "";
  const byReason: Record<string, FindingIssue[]> = {
    "Needs another look": [],
    "May be less noticeable": [],
    "More to review": [],
  };
  for (const issue of issues) {
    if (issue.representative.confidence === "low") byReason["Needs another look"]!.push(issue);
    else if (issue.representative.severity === "medium" || issue.representative.severity === "info") byReason["May be less noticeable"]!.push(issue);
    else byReason["More to review"]!.push(issue);
  }
  const groups = Object.entries(byReason).filter(([, group]) => group.length).map(([reason, group]) =>
    "<details class=\"hidden-group\"><summary>" + reason + " <span>" + group.length + "</span></summary><div class=\"issue-list\">" + group.map((issue) => issueCard(issue, false)).join("") + "</div></details>").join("");
  const count = issues.length;
  return "<details class=\"section hidden-section\"><summary><span>" + count + " more " + (count === 1 ? "issue" : "issues") + " hidden</span><span>Show by reason</span></summary><div class=\"hidden-content\">" + groups + "</div></details>";
}

function budgetName(metric: RouteBudgetStatus["metric"]): string {
  const names: Record<RouteBudgetStatus["metric"], string> = {
    dbCalls: "database requests",
    outboundFetches: "calls to other services",
    sequentialAwaits: "steps that wait",
    clientComponents: "browser-heavy parts",
    heavyImports: "large add-ons",
  };
  return names[metric];
}

function budgetSection(statuses: RouteBudgetStatus[], labels: PlaceLabels): string {
  const visible = statuses.filter((status) => status.current > 0 || status.status === "increased" || status.status === "improved");
  const changed = visible.filter((status) => status.status === "increased" || status.status === "improved").length;
  const summary = visible.length ? visible.length + (visible.length === 1 ? " entry" : " entries") + " · " + changed + " changed" : "Nothing above zero";
  const rows = visible.slice(0, 30).map((status) => {
    const place = placeNameFromRoute(status.route, labels);
    let value = status.status === "increased" ? "went up to " + status.current + " (limit " + status.budget + ")"
      : status.status === "recorded" ? "starting point: " + status.budget
        : status.status === "improved" ? "improved; new limit " + status.budget
          : "current: " + status.current + " (limit " + status.budget + ")";
    return "<li><strong>" + escapeHtml(place) + "</strong><span>" + escapeHtml(budgetName(status.metric)) + "</span><span>" + escapeHtml(value) + "</span></li>";
  }).join("");
  const content = rows ? "<ul class=\"budget-list\">" + rows + "</ul>" : "<p class=\"quiet\">No saved limits to show yet.</p>";
  return "<details class=\"fold\"><summary><span>Saved limits</span><span class=\"fold-note\">" + escapeHtml(summary) + "</span></summary>" + content + "</details>";
}

function changesSection(diff: SnapshotDiff, labels: PlaceLabels): string {
  const summary = diff.new.length + " new · " + diff.resolved.length + " fixed · " + diff.needsReview.length + " need another look";
  const groups = [
    ["New", diff.new, "+"],
    ["Fixed", diff.resolved, "✓"],
    ["Need another look", diff.needsReview, "•"],
  ] as const;
  const content = groups.filter(([, findings]) => findings.length).map(([name, findings, mark]) =>
    "<section class=\"change-group\"><h3>" + name + " · " + findings.length + "</h3>" + simpleChangeItems([...findings], labels, mark) + "</section>").join("");
  return "<details class=\"fold\"><summary><span>Changes since your last check</span><span class=\"fold-note\">" + escapeHtml(summary) + "</span></summary>" + (content || "<p class=\"quiet\">Nothing changed.</p>") + "</details>";
}

const css = [
  ":root{color-scheme:light dark;font-family:Inter,'Segoe UI',system-ui,sans-serif;font-synthesis:none;text-rendering:optimizeLegibility;--bg:#f3f5f2;--paper:#fff;--paper-soft:#f7f9f6;--ink:#17241d;--muted:#617067;--line:#dce4de;--green:#176c4b;--green-soft:#e5f3eb;--amber:#8a5712;--amber-soft:#fff2d6;--red:#a4422e;--red-soft:#fbe8e1;--hero:#10251c;--shadow:0 14px 36px rgba(22,42,30,.06}",
  "*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);line-height:1.5}button,summary{font:inherit}a{color:inherit}.hero{background:var(--hero);color:#f5fbf6}.hero-inner,.shell{width:min(1020px,calc(100% - 40px));margin:auto}.hero-inner{padding:24px 0 30px}.masthead,.brand,.hero-meta,.section-heading,.issue-topline,.section-header,.comparison-grid,.mini-counts,.change-columns,.fold>summary{display:flex;justify-content:space-between;align-items:center;gap:16px}.brand{text-decoration:none;font-size:13px;font-weight:850;letter-spacing:.13em}.brand-icon{width:34px;height:34px;border:1px solid #6fa58a;border-radius:10px;display:grid;place-items:center;color:#84d6ae;font-size:17px}.hero-meta{font-size:12px;color:#c4d6ca}.hero-copy{max-width:760px;margin-top:35px}.kicker{text-transform:uppercase;letter-spacing:.13em;color:#168052;font-size:10px;font-weight:800;margin:0 0 5px}.hero .kicker{color:#7bd3a4}.hero h1{font-size:clamp(34px,6vw,58px);line-height:1.03;letter-spacing:-.055em;margin:0 0 12px}.verdict{font-size:clamp(16px,2.4vw,21px);font-weight:650;max-width:720px;margin:0}.disclaimer{font-size:12px;color:#c4d6ca;margin:11px 0 0}.shell{padding:22px 0 50px}.section{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:22px;margin:0 0 16px;box-shadow:var(--shadow)}.section-heading{align-items:flex-end;margin-bottom:15px}.section-heading h2,.section-header h2{font-size:21px;letter-spacing:-.035em;margin:0}.section-heading .kicker{margin:0 0 5px}.comparison-grid{align-items:stretch}.comparison-card{flex:1;min-width:0;padding:17px 19px;border:1px solid var(--line);border-radius:12px;background:var(--paper-soft)}.comparison-card.current{border-color:#75bb91;background:var(--green-soft)}.comparison-label{margin:0 0 10px;color:var(--muted);font-size:12px;font-weight:750;text-transform:uppercase;letter-spacing:.08em}.comparison-number{display:flex;align-items:baseline;gap:9px;margin:0}.comparison-number strong{font-size:43px;line-height:1;font-weight:800;letter-spacing:-.06em}.comparison-number span{color:var(--muted);font-size:13px}.mini-counts{justify-content:flex-start;margin-top:13px;color:var(--muted);font-size:12px}.mini-counts span{padding:5px 8px;border:1px solid var(--line);border-radius:20px}.mini-counts b{color:var(--ink)}.first-run{margin:14px 0 0;padding:12px 14px;border-radius:9px;background:var(--paper-soft);color:var(--muted);font-size:13px}.change-columns{align-items:flex-start;margin-top:20px}.change-columns>div{flex:1;min-width:0}.change-columns h3{margin:0 0 9px;font-size:14px}.change-columns h3 span{color:var(--green);margin-right:5px}.change-columns>div:last-child h3 span{color:var(--amber)}.change-list{list-style:none;margin:0;padding:0}.change-list li{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.change-mark{flex:none;width:22px;height:22px;display:grid;place-items:center;border:1px solid currentColor;border-radius:50%;font-size:12px;font-weight:800;color:var(--green)}.change-columns>div:last-child .change-mark{color:var(--amber)}.change-list strong{display:block;font-size:12px}.change-list small{display:block;color:var(--muted);font-size:11px;margin-top:2px}.section-header{align-items:flex-end;margin-bottom:14px}.section-header p{margin:5px 0 0;color:var(--muted);font-size:13px}.section-count{color:var(--muted);font-size:12px}.issue-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.issue-card{min-width:0;padding:17px;border:1px solid var(--line);border-radius:12px;background:var(--paper-soft)}.issue-card.prominent{border-left:4px solid var(--green)}.issue-topline{align-items:flex-start;font-size:11px}.place{color:var(--green);font-weight:750}.certainty{color:var(--muted);text-align:right}.certainty span{font-size:12px}.issue-card h3{font-size:16px;line-height:1.3;letter-spacing:-.02em;margin:13px 0 5px}.feeling{margin:0;color:var(--muted);font-size:13px}.fix-hint{margin:11px 0 0;font-size:12px}.fix-hint strong{color:var(--green)}.location-count{display:inline-flex;margin:12px 0 0;padding:5px 9px;border-radius:6px;background:#eaf0eb;color:#364b3d;font-size:11px;font-weight:700}.technical{margin-top:12px;border-top:1px solid var(--line);padding-top:9px}.technical summary{cursor:pointer;color:var(--muted);font-size:11px;font-weight:650}.technical p{font-size:10px;color:var(--muted)}.technical ul{list-style:none;padding:0;margin:8px 0}.technical li{padding:9px 0;border-top:1px solid var(--line);font-size:10px;overflow-wrap:anywhere}.technical li strong,.technical li span,.technical li code{display:block}.technical li span{color:var(--muted);margin:2px 0}.technical li p{margin:3px 0}.quiet{color:var(--muted);font-size:12px;margin:0;padding:8px 0}.hidden-section{padding:0;overflow:hidden}.hidden-section>summary{cursor:pointer;list-style:none;padding:16px 20px;font-size:14px;font-weight:750}.hidden-section>summary::-webkit-details-marker,.fold>summary::-webkit-details-marker{display:none}.hidden-section>summary span:last-child{font-size:11px;color:var(--muted);font-weight:500}.hidden-content{padding:0 18px 16px}.hidden-group{border-top:1px solid var(--line)}.hidden-group summary{padding:12px 2px;cursor:pointer;font-size:12px;font-weight:700;list-style:none}.hidden-group summary span{float:right;color:var(--muted)}.hidden-group .issue-list{padding:0 0 12px}.scale-note{display:flex;gap:13px;align-items:flex-start;margin:0 0 16px;padding:15px 17px;border:1px solid #ebd09a;border-radius:12px;background:var(--amber-soft)}.scale-mark{width:24px;height:24px;border:1px solid var(--amber);color:var(--amber);border-radius:50%;display:grid;place-items:center;flex:none;font-weight:800}.scale-note h2{font-size:14px;margin:0 0 4px}.scale-note p{font-size:12px;color:var(--muted);margin:0}.scale-top{margin:10px 0 0!important;padding-left:18px}.scale-top li{margin:4px 0}.fold{overflow:hidden;margin-top:9px;border:1px solid var(--line);border-radius:10px;background:var(--paper)}.fold>summary{padding:13px 15px;cursor:pointer;list-style:none;font-size:12px;font-weight:750}.fold>summary:before{content:'+';margin-right:9px;color:var(--green)}.fold[open]>summary:before{content:'−'}.fold-note{margin-left:auto;color:var(--muted);font-size:11px;font-weight:500;text-align:right}.budget-list{display:grid;gap:7px;list-style:none;margin:0;padding:12px 15px;border-top:1px solid var(--line)}.budget-list li{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;font-size:11px}.budget-list li span{color:var(--muted)}.change-group{padding:12px 15px;border-top:1px solid var(--line)}.change-group h3{font-size:12px;margin:0 0 6px}.footer{padding:12px 2px;color:var(--muted);font-size:11px}.skip-link{position:absolute;left:-10000px}.skip-link:focus{left:10px;top:10px;background:var(--paper);padding:8px;z-index:2}button:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #168052;outline-offset:3px}",
  "@media(prefers-color-scheme:dark){:root{--bg:#101713;--paper:#17211b;--paper-soft:#1d2a22;--ink:#eff7f0;--muted:#aabbb0;--line:#34453a;--green:#83d1a1;--green-soft:#20382a;--amber:#f0c878;--amber-soft:#352e1e;--red:#ff987a;--red-soft:#39251f;--hero:#0d2018;--shadow:0 16px 38px rgba(0,0,0,.18)}.location-count{background:#2b3c31;color:#e7f2e9}}",
  ".area-list{list-style:none;display:grid;gap:7px;padding:10px 14px 13px;margin:0}.area-list li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid var(--line);font-size:11px}.area-list li span{flex:none;color:var(--muted)}",
  "@media(max-width:680px){.hero-inner,.shell{width:calc(100% - 28px)}.hero-inner{padding:18px 0 23px}.hero-copy{margin-top:27px}.hero-meta{font-size:10px}.section{padding:16px 14px;border-radius:13px}.section-heading{align-items:flex-start}.comparison-grid,.change-columns{flex-direction:column}.comparison-card{width:100%}.issue-list{grid-template-columns:1fr}.issue-topline{gap:8px}.certainty{max-width:55%}.budget-list li{grid-template-columns:1fr;gap:2px;padding:7px 0;border-bottom:1px solid var(--line)}.fold>summary{align-items:flex-start}.fold-note{max-width:55%}.scale-note{padding:12px}.section-header{gap:8px}.section-count{max-width:100px;text-align:right}}",
  "@media(prefers-reduced-motion:reduce){*,*:before,*:after{scroll-behavior:auto!important;animation-duration:.01ms!important;transition-duration:.01ms!important}}",
].join("\n");

export function renderDashboard(
  current: Snapshot,
  previous: Snapshot | null,
  diff: SnapshotDiff,
  config: ToolConfig | null,
  waivers: Waiver[] = [],
  budgetStatuses: RouteBudgetStatus[] = current.budgetStatuses ?? [],
  _cliPath = "",
  labels: PlaceLabels = {},
): string {
  const today = new Date().toISOString().slice(0, 10);
  const currentIssues = filterOpen(current.findings, waivers, today, labels);
  const previousIssues = previous ? filterOpen(previous.findings, waivers, today, labels) : [];
  const priorities = new Map(current.routes.map((route) => [route.route, route.priority]));
  const ranked = [...currentIssues].sort((a, b) => importance(b, priorities) - importance(a, priorities) || titleFor(a).localeCompare(titleFor(b)) || a.file.localeCompare(b.file));
  const top = ranked.slice(0, 5);
  const hidden = ranked.slice(5);
  const hasScale = Number.isFinite(config?.expectedUsers) && (config?.expectedUsers ?? 0) > 0 && Number.isFinite(config?.targetRps) && (config?.targetRps ?? 0) > 0;
  const highItems = currentIssues.filter((issue) => ["critical", "high"].includes(issue.representative.severity) && issue.representative.confidence === "high");
  const status = currentIssues.length === 0 ? "Looking good" : !hasScale ? "Okay for now" : highItems.length ? "Needs attention" : "Okay for now";
  const reason = currentIssues.length === 0
    ? "Your current check found no problems in the patterns it knows."
    : !hasScale
      ? "Without an idea of how busy your app will be, we cannot sort these by impact. " + currentIssues.length + " " + (currentIssues.length === 1 ? "thing may slow" : "things may slow") + " your app as more people use it."
      : highItems.length
        ? highItems.length + " things are likely to slow your app down as more people use it."
        : currentIssues.length + " things are worth reviewing before your app gets busier.";
  const verdict = "<p class=\"verdict\">" + escapeHtml(reason) + "</p>";
  const items = top.length ? "<div class=\"issue-list\">" + top.map((issue) => issueCard(issue, true)).join("") + "</div>" : "<p class=\"quiet\">You have nothing to fix from this check.</p>";
  const scaleTop = !hasScale && ranked.length ? "<p class=\"scale-top-label\"><strong>Start with these first:</strong></p><ol class=\"scale-top\">" + ranked.slice(0, 3).map((issue) => "<li>" + escapeHtml(titleFor(issue)) + "</li>").join("") + "</ol>" : "";
  const scaleNote = !hasScale
    ? "<aside class=\"scale-note\"><span class=\"scale-mark\" aria-hidden=\"true\">i</span><div><h2>Help us sort these by what matters most</h2><p>Tell your coding assistant how many people you expect and how busy your app might get. It can save this once in your project settings.</p>" + scaleTop + "</div></aside>"
    : "";
  const generatedAt = new Date().toISOString().slice(0, 10);
  const checkCount = current.routes.length;
  const basics = "<header class=\"hero\"><div class=\"hero-inner\"><div class=\"masthead\"><a class=\"brand\" href=\"#main\" aria-label=\"Rushhour report home\"><span class=\"brand-icon\" aria-hidden=\"true\">↗</span><span>" + escapeHtml(PRODUCT_NAME.toUpperCase()) + "</span></a><div class=\"hero-meta\"><span>" + checkCount + " " + (checkCount === 1 ? "part" : "parts") + " of your app checked</span></div></div><div class=\"hero-copy\"><p class=\"kicker\">Your app at a glance</p><h1>" + escapeHtml(status) + "</h1>" + verdict + "<p class=\"disclaimer\">This check reads your code; it does not measure live speed.</p></div></div></header>";
  const progress = comparisonSection(currentIssues, previousIssues, diff, labels, Boolean(previous), previous?.lastDiff);
  const left = "<section class=\"section\"><div class=\"section-header\"><div><p class=\"kicker\">Next steps</p><h2>What’s left</h2><p>Start with these. They are the issues people are most likely to notice.</p></div><span class=\"section-count\">" + top.length + " shown</span></div>" + items + "</section>";
  const extra = hiddenIssues(hidden);
  const technicalCategories = groupNames.map((group) => {
    const matches = currentIssues.filter((issue) => groupFor(issue) === group);
    if (!matches.length) return "";
    const text = matches.length + " " + (matches.length === 1 ? "issue" : "issues");
    const rows = matches.map((issue) => "<li><strong>" + escapeHtml(titleFor(issue)) + "</strong><span>" + escapeHtml(databaseCount(issue)) + "</span></li>").join("");
    return "<details class=\"hidden-group\"><summary>" + escapeHtml(group) + " <span>" + text + "</span></summary><ul class=\"area-list\">" + rows + "</ul></details>";
  }).join("");
  const remaining = "<details class=\"fold\"><summary><span>Browse all by area</span><span class=\"fold-note\">" + currentIssues.length + " total</span></summary><div class=\"hidden-content\">" + (technicalCategories || "<p class=\"quiet\">Nothing else to show.</p>") + "</div></details>";
  const history = previous ? changesSection(diff, labels) : "";
  const otherDetails = extra + remaining + budgetSection(budgetStatuses, labels) + history;
  return [
    "<!doctype html>",
    "<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"description\" content=\"A plain-language summary of your app performance review.\"><title>" + escapeHtml(PRODUCT_NAME) + " · Your app at a glance</title><style>" + css + "</style></head><body>",
    "<a class=\"skip-link\" href=\"#main\">Skip to report</a>",
    basics,
    "<main id=\"main\" class=\"shell\">",
    scaleNote,
    progress,
    left,
    otherDetails,
    "<footer class=\"footer\">" + escapeHtml(PRODUCT_NAME) + " · checked " + escapeHtml(generatedAt) + "</footer>",
    "</main></body></html>",
  ].join("\n");
}
