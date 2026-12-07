import { readFile, writeFile } from "node:fs/promises";
import { resolve, relative, sep, join } from "node:path";
import { CATALOG_ITEMS, FAMILIES } from "./catalog/seed.generated.js";
import { PRODUCT_NAME } from "./product.js";
import { detect } from "./detect/index.js";
import { disposeProject } from "./detect/project.js";
import { plannedFamilies, runRules } from "./rules/registry.js";
import type { Finding, ScaleContext } from "./rules/types.js";
import { renderCoverage } from "./report/coverage.js";
import { ruleSummary, selectDefaultFindings } from "./report/scan-output.js";
import { diffSnapshots, renderReport, scaleState } from "./report/render.js";
import { initializeState, readJson, readSnapshot, writeSnapshot, type BudgetConfig, type Snapshot, type SnapshotDiff, type ToolConfig, type Waiver } from "./state/state.js";
import { ratchetBudgets } from "./state/budgets.js";
import { findingId } from "./report/finding-id.js";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { renderDashboard } from "./report/dashboard.js";
import { attachFindingIdentity } from "./report/finding-identity.js";
import type { PlaceLabels } from "./report/plain-language.js";

function value(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
}

function redact(value: string): string {
  return value
    .replace(/(postgres(?:ql)?:\/\/)[^\s"'`]+/gi, "$1[redacted]")
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^/@\s]+:[^/@\s]+@/gi, "$1[redacted]@")
    .replace(/\b(?:sk|rk|pk)_[A-Za-z0-9_-]{12,}\b/g, "[redacted]");
}

interface SnapshotWithWarnings extends Snapshot { scanWarnings?: string[] }

function scanOptions(args: string[]) {
  const rawMaxFiles = value(args, "--max-files");
  const maxFiles = rawMaxFiles === undefined ? undefined : Number(rawMaxFiles);
  if (maxFiles !== undefined && (!Number.isInteger(maxFiles) || maxFiles < 1)) throw new Error("--max-files must be a positive integer.");
  return { maxFiles, includeTests: args.includes("--include-tests") };
}

async function readPlaceLabels(root: string): Promise<PlaceLabels> {
  const raw = await readJson<unknown>(join(root, "." + PRODUCT_NAME, "labels.json"), {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([route, label]) => [route, label.trim()])
    .filter(([, label]) => Boolean(label)));
}

async function makeSnapshot(root: string, options = scanOptions([])): Promise<SnapshotWithWarnings> {
  const result = detect(root, options);
  try {
    const config = await readJson<ToolConfig | null>(join(root, `.${PRODUCT_NAME}`, "config.json"), null);
    const scale: ScaleContext = { expectedUsers: config?.expectedUsers ?? null, targetRps: config?.targetRps ?? null };
    const rawFindings = result.stack.supported ? runRules(FAMILIES, {
      root: result.root,
      stack: result.stack,
      project: result.project.project,
      sourceFiles: result.project.sourceFiles,
      routes: result.project.routes,
      sourceRoutes: result.project.sourceRoutes,
      items: CATALOG_ITEMS,
    }, scale) : [];
    const findings = attachFindingIdentity(rawFindings, result.project.sourceFiles, root);
    const fileHashes: Record<string, string> = {};
    for (const file of result.project.sourceFiles) {
      const rel = relative(root, file.getFilePath()).split(sep).join("/");
      fileHashes[rel] = createHash("sha256").update(await readFile(file.getFilePath())).digest("hex");
    }
    for (const finding of findings) {
      if (fileHashes[finding.evidence.file]) continue;
      try { fileHashes[finding.evidence.file] = createHash("sha256").update(await readFile(resolve(root, finding.evidence.file))).digest("hex"); }
      catch { /* evidence can become stale when its file disappears */ }
    }
    return {
      stack: result.stack,
      findings,
      routes: result.project.routes,
      fileHashes: Object.fromEntries(Object.entries(fileHashes).sort(([a], [b]) => a.localeCompare(b))),
      ...(result.project.warnings.length ? { scanWarnings: result.project.warnings } : {}),
    };
  } finally {
    disposeProject(result.project);
  }
}

function compactFindings(findings: Finding[], limit: number, labels: PlaceLabels = {}): Array<Record<string, unknown>> {
  return findings.slice(0, limit).map((finding) => ({
    rule: finding.ruleId,
    id: findingId(finding, labels),
    route: redact(finding.route),
    file: redact(finding.evidence.file),
    line: finding.evidence.line,
    message: redact(finding.message),
    severity: finding.severity,
    confidence: finding.confidence,
    evidence: finding.evidenceLevel,
  }));
}

function byRoute(findings: Finding[]): Array<{ route: string; count: number }> {
  const counts = new Map<string, number>();
  for (const finding of findings) counts.set(finding.route, (counts.get(finding.route) ?? 0) + 1);
  return [...counts.entries()].map(([route, count]) => ({ route: redact(route), count }));
}

function snapshotSignature(snapshot: Snapshot): string {
  const findings = [...snapshot.findings].sort((a, b) => a.route.localeCompare(b.route) || a.ruleId.localeCompare(b.ruleId) || a.evidence.file.localeCompare(b.evidence.file) || a.evidence.line - b.evidence.line);
  const fileHashes = Object.fromEntries(Object.entries(snapshot.fileHashes).sort(([a], [b]) => a.localeCompare(b)));
  return JSON.stringify([snapshot.stack, findings, snapshot.routes, fileHashes]);
}

function openDashboard(path: string): void {
  const target = process.platform === "win32" ? path : pathToFileURL(path).href;
  const [command, args] = process.platform === "win32" ? ["explorer.exe", [target]]
    : process.platform === "darwin" ? ["open", [target]] : ["xdg-open", [target]];
  const child = spawn(command, args, { detached: true, stdio: "ignore", windowsHide: true });
  child.once("error", (error) => process.stderr.write(`Could not open the Rushhour dashboard automatically: ${error.message}\n`));
  child.unref();
}

function isCurrentDiff(diff: SnapshotDiff | undefined): diff is SnapshotDiff {
  return Boolean(diff && Array.isArray(diff.resolved) && Array.isArray(diff.needsReview) && Array.isArray(diff.new) && Array.isArray(diff.routeDeltas));
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(`rushhour — static performance and scalability checks\n\nUsage:\n  npx rushhour [scan] [options]\n  npx rushhour <command> [options]\n\nCommands:\n  scan       Scan the project (default; read-only)\n  detect     Show the detected stack and route inventory\n  coverage   Show which catalog checks are implemented or unverified\n  report     Save a comparison report and dashboard\n  recheck    Refresh the saved report and dashboard\n  config     Set expected users and peak requests per second\n\nOptions:\n  --root <path>             Project to scan (default: current directory)\n  --all                     Show every finding instead of the short prioritized list\n  --rule <family>           Show findings for one implemented rule family\n  --coverage                Print detector and catalog coverage\n  --max-files <number>      Set the source-file limit (default: 5000)\n  --include-tests           Include tests, scripts, and migrations\n  --ci [--fail-on <values>] Set a CI exit gate (critical,new)\n  --open                    Open the report dashboard in a browser\n  --expected-users <number> Set with --target-rps when using config\n  --target-rps <number>     Set with --expected-users when using config\n  -h, --help                Show this help\n\nExamples:\n  npx rushhour scan --root .\n  npx rushhour scan --coverage --root .\n  npx rushhour report --open --root .\n  npx rushhour config --expected-users 10000 --target-rps 100 --root .\n\nScanning is static: it does not run the app or measure live performance.\n`);
    return;
  }
  const command = args[0] && !args[0].startsWith("-") ? args[0] : "scan";
  const root = resolve(value(args, "--root") ?? process.cwd());
  const options = scanOptions(args);
  if (command === "config") {
    const usersRaw = value(args, "--expected-users");
    const rpsRaw = value(args, "--target-rps");
    const expectedUsers = Number(usersRaw);
    const targetRps = Number(rpsRaw);
    if (!usersRaw || !rpsRaw || !Number.isInteger(expectedUsers) || expectedUsers < 1 || !Number.isFinite(targetRps) || targetRps <= 0) {
      throw new Error("config requires --expected-users <positive integer> and --target-rps <positive number>.");
    }
    await initializeState(root);
    const path = join(root, `.${PRODUCT_NAME}`, "config.json");
    const config = await readJson<ToolConfig>(path, { expectedUsers: null, targetRps: null, scaleNotes: "", scaleGate: { expectedUsers: 10000, targetRps: 100 } });
    const updated = { ...config, expectedUsers, targetRps, scaleNotes: "Scale target configured by the developer." };
    await writeFile(path, JSON.stringify(updated, null, 2) + "\n", "utf8");
    process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, config: `.${PRODUCT_NAME}/config.json`, expectedUsers, targetRps }) + "\n");
    return;
  }
  if (command === "coverage" || args.includes("--coverage")) {
    const config = await readJson<ToolConfig | null>(join(root, `.${PRODUCT_NAME}`, "config.json"), null);
    const result = detect(root, options);
    const budgets = await readJson<BudgetConfig>(join(root, `.${PRODUCT_NAME}`, "budgets.json"), { version: 1, routes: {} });
    const hasBudgets = Object.keys(budgets.routes ?? {}).length > 0;
    try {
      const scaleContext = { expectedUsers: config?.expectedUsers ?? null, targetRps: config?.targetRps ?? null };
      const findings = result.stack.supported ? runRules(FAMILIES, {
        root: result.root,
        stack: result.stack,
        project: result.project.project,
        sourceFiles: result.project.sourceFiles,
        routes: result.project.routes,
        sourceRoutes: result.project.sourceRoutes,
        items: CATALOG_ITEMS,
      }, scaleContext) : [];
      process.stdout.write(renderCoverage(CATALOG_ITEMS, FAMILIES, scaleState(config), result.stack.supported, hasBudgets, { stack: result.stack, scale: scaleContext, findings }) + (result.project.warnings.length ? `\nWarnings: ${result.project.warnings.join(" ")}` : "") + "\n");
    } finally { disposeProject(result.project); }
    return;
  }
  if (command === "detect") {
    const result = detect(root, options);
    try {
      process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, stack: result.stack, routeCount: result.project.routes.length, routeMap: result.project.routes.map(({ route, file, kind, dbCalls, reachableDbCalls, outboundFetches, sequentialAwaits, clientComponents, heavyImports, priority }) => ({ route, file, kind, dbCalls, reachableDbCalls, outboundFetches, sequentialAwaits, clientComponents, heavyImports, priority })), ...(result.project.warnings.length ? { warnings: result.project.warnings } : {}) }, null, 2) + "\n");
    } finally { disposeProject(result.project); }
    return;
  }
  if (["scan", "audit", "fix"].includes(command)) {
    const labels = await readPlaceLabels(root);
    const snapshot = await makeSnapshot(root, options);
    const ruleFilter = value(args, "--rule");
    const findings = ruleFilter ? snapshot.findings.filter((finding) => finding.family === ruleFilter) : snapshot.findings;
    const selectedFindings = args.includes("--all") ? findings : selectDefaultFindings(findings, snapshot.routes);
    const limit = selectedFindings.length;
    const output: Record<string, unknown> = {
      product: PRODUCT_NAME,
      stack: snapshot.stack.framework,
      supported: snapshot.stack.supported,
      routeCount: snapshot.routes.length,
      unverifiedD2Families: plannedFamilies().length,
      ...(ruleFilter ? { rule: ruleFilter } : {}),
      ...(snapshot.scanWarnings ? { warnings: snapshot.scanWarnings } : {}),
      ruleSummary: ruleSummary(findings, ruleFilter),
      byRoute: byRoute(selectedFindings),
      findings: compactFindings(selectedFindings, limit, labels),
      truncated: findings.length > limit,
    };
    if (args.includes("--ci")) {
      const previous = await readSnapshot(root);
      const diff = diffSnapshots(previous, snapshot, labels);
      const failOn = (value(args, "--fail-on") ?? "critical").split(",").map((part) => part.trim());
      const critical = snapshot.findings.some((finding) => finding.severity === "critical");
      const failOnNew = failOn.includes("new") || failOn.includes("regression");
      const missingLastRun = !previous && failOnNew;
      output.ci = { critical, new: diff.new.length, lastRun: previous ? "available" : "missing", exit: critical && failOn.includes("critical") || diff.new.length > 0 && failOnNew || missingLastRun ? 1 : 0 };
      process.stdout.write(JSON.stringify(output) + "\n");
      if ((output.ci as { exit: number }).exit) process.exitCode = 1;
      return;
    }
    process.stdout.write(JSON.stringify(output) + "\n");
    return;
  }
  if (command === "report" || command === "recheck") {
    await initializeState(root);
    const previous = await readSnapshot(root);
    const labels = await readPlaceLabels(root);
    const snapshot = await makeSnapshot(root, scanOptions([]));
    const unchanged = previous && snapshotSignature(previous) === snapshotSignature(snapshot);
    const diff = command === "report" && unchanged && isCurrentDiff(previous?.lastDiff) ? previous.lastDiff : diffSnapshots(previous, snapshot, labels);
    const config = await readJson<ToolConfig | null>(join(root, `.${PRODUCT_NAME}`, "config.json"), null);
    const waivers = await readJson<Waiver[]>(join(root, `.${PRODUCT_NAME}`, "waivers.json"), []);
    const budgetPath = join(root, `.${PRODUCT_NAME}`, "budgets.json");
    const existingBudgets = await readJson<unknown>(budgetPath, { version: 1, routes: {} });
    const { config: budgets, statuses: budgetStatuses } = ratchetBudgets(existingBudgets, snapshot.routes);
    await writeFile(budgetPath, JSON.stringify(budgets, null, 2) + "\n", "utf8");
    const state = { ...snapshot, budgetStatuses, lastDiff: diff };
    await writeSnapshot(root, state);
    const report = renderReport(state, FAMILIES, CATALOG_ITEMS, diff, scaleState(config), waivers, budgetStatuses);
    await writeFile(join(root, `.${PRODUCT_NAME}`, "report.md"), report, "utf8");
    const dashboardPath = join(root, `.${PRODUCT_NAME}`, "report.html");
    await writeFile(dashboardPath, renderDashboard(state, previous, diff, config, waivers, budgetStatuses, resolve(process.argv[1] ?? "rushhour.js"), labels), "utf8");
    if (args.includes("--open")) openDashboard(dashboardPath);
    process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, report: `.${PRODUCT_NAME}/report.md`, dashboard: `.${PRODUCT_NAME}/report.html`, opened: args.includes("--open"), findings: snapshot.findings.length, resolved: diff.resolved.length, needsReview: diff.needsReview.length, new: diff.new.length }) + "\n");
    return;
  }
  process.stderr.write(`Usage: node scripts/dist/${PRODUCT_NAME}.js [scan|audit|fix|detect|report|recheck|coverage|config] [--root PATH] [--all] [--max-files N] [--include-tests] [--open] [--expected-users N --target-rps N] [--ci --fail-on critical,new]\n`);
  process.exitCode = 2;
}

void main();
