import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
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
import { initializeState, readJson, readSnapshot, writeSnapshot, type Snapshot, type ToolConfig, type Waiver } from "./state/state.js";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { renderDashboard } from "./report/dashboard.js";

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

async function makeSnapshot(root: string, options = scanOptions([])): Promise<SnapshotWithWarnings> {
  const result = detect(root, options);
  try {
    const config = await readJson<ToolConfig | null>(join(root, `.${PRODUCT_NAME}`, "config.json"), null);
    const scale: ScaleContext = { expectedUsers: config?.expectedUsers ?? null, targetRps: config?.targetRps ?? null };
    const findings = result.stack.supported ? runRules(FAMILIES, {
      root: result.root,
      stack: result.stack,
      project: result.project.project,
      sourceFiles: result.project.sourceFiles,
      routes: result.project.routes,
      sourceRoutes: result.project.sourceRoutes,
      items: CATALOG_ITEMS,
    }, scale) : [];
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

function compactFindings(findings: Finding[], limit: number): Array<Record<string, unknown>> {
  return findings.slice(0, limit).map((finding) => ({
    rule: finding.ruleId,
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

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0] && !args[0].startsWith("-") ? args[0] : "scan";
  const root = resolve(value(args, "--root") ?? process.cwd());
  const options = scanOptions(args);
  if (command === "coverage" || args.includes("--coverage")) {
    const config = await readJson<ToolConfig | null>(join(root, `.${PRODUCT_NAME}`, "config.json"), null);
    const result = detect(root, options);
    const hasBudgets = existsSync(join(root, `.${PRODUCT_NAME}`, "budgets.json"));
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
      process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, stack: result.stack, routeCount: result.project.routes.length, routeMap: result.project.routes.map(({ route, file, kind, dbCalls, outboundFetches, sequentialAwaits, clientComponents, heavyImports, priority }) => ({ route, file, kind, dbCalls, outboundFetches, sequentialAwaits, clientComponents, heavyImports, priority })), ...(result.project.warnings.length ? { warnings: result.project.warnings } : {}) }, null, 2) + "\n");
    } finally { disposeProject(result.project); }
    return;
  }
  if (["scan", "audit", "fix"].includes(command)) {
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
      findings: compactFindings(selectedFindings, limit),
      truncated: findings.length > limit,
    };
    if (args.includes("--ci")) {
      const previous = await readSnapshot(root);
      const diff = diffSnapshots(previous, snapshot);
      const failOn = (value(args, "--fail-on") ?? "critical").split(",").map((part) => part.trim());
      const critical = snapshot.findings.some((finding) => finding.severity === "critical");
      const missingBaseline = !previous && failOn.includes("regression");
      output.ci = { critical, regressions: diff.regressions.length, baseline: previous ? "available" : "missing", exit: critical && failOn.includes("critical") || diff.regressions.length > 0 && failOn.includes("regression") || missingBaseline ? 1 : 0 };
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
    const snapshot = await makeSnapshot(root);
    const unchanged = previous && snapshotSignature(previous) === snapshotSignature(snapshot);
    const diff = command === "report" && unchanged && previous?.lastDiff ? previous.lastDiff : diffSnapshots(previous, snapshot);
    const state = { ...snapshot, lastDiff: diff };
    const config = await readJson<ToolConfig | null>(join(root, `.${PRODUCT_NAME}`, "config.json"), null);
    const waivers = await readJson<Waiver[]>(join(root, `.${PRODUCT_NAME}`, "waivers.json"), []);
    await writeSnapshot(root, state);
    const report = renderReport(state, FAMILIES, CATALOG_ITEMS, diff, scaleState(config), waivers);
    await writeFile(join(root, `.${PRODUCT_NAME}`, "report.md"), report, "utf8");
    const dashboardPath = join(root, `.${PRODUCT_NAME}`, "report.html");
    await writeFile(dashboardPath, renderDashboard(state, previous, diff, config, waivers), "utf8");
    if (args.includes("--open")) openDashboard(dashboardPath);
    process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, report: `.${PRODUCT_NAME}/report.md`, dashboard: `.${PRODUCT_NAME}/report.html`, opened: args.includes("--open"), findings: snapshot.findings.length, fixed: diff.fixed.length, regressions: diff.regressions.length, stale: diff.stale.length }) + "\n");
    return;
  }
  process.stderr.write(`Usage: node scripts/dist/${PRODUCT_NAME}.js [scan|audit|fix|detect|report|recheck|coverage] [--root PATH] [--all] [--max-files N] [--include-tests] [--open] [--ci --fail-on critical,regression]\n`);
  process.exitCode = 2;
}

void main();
