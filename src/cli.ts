import { readFile, writeFile } from "node:fs/promises";
import { resolve, relative, sep, join } from "node:path";
import { CATALOG_ITEMS, FAMILIES } from "./catalog/seed.generated.js";
import { PRODUCT_NAME } from "./product.js";
import { detect } from "./detect/index.js";
import { runRules } from "./rules/registry.js";
import type { Finding } from "./rules/types.js";
import { renderCoverage } from "./report/coverage.js";
import { diffSnapshots, renderReport } from "./report/render.js";
import { initializeState, readSnapshot, writeSnapshot, type Snapshot } from "./state/state.js";
import { createHash } from "node:crypto";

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

async function makeSnapshot(root: string): Promise<Snapshot> {
  const result = detect(root);
  const findings = result.stack.supported ? runRules(FAMILIES, {
    root: result.root,
    stack: result.stack,
    project: result.project.project,
    sourceFiles: result.project.sourceFiles,
    routes: result.project.routes,
    items: CATALOG_ITEMS,
  }) : [];
  const fileHashes: Record<string, string> = {};
  for (const file of result.project.sourceFiles) {
    const rel = relative(root, file.getFilePath()).split(sep).join("/");
    fileHashes[rel] = createHash("sha256").update(await readFile(file.getFilePath())).digest("hex");
  }
  return { stack: result.stack, findings, routes: result.project.routes, fileHashes };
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
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([route, count]) => ({ route: redact(route), count }));
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0] && !args[0].startsWith("-") ? args[0] : "scan";
  const root = resolve(value(args, "--root") ?? process.cwd());
  if (command === "coverage" || args.includes("--coverage")) {
    process.stdout.write(renderCoverage(CATALOG_ITEMS, FAMILIES) + "\n");
    return;
  }
  if (command === "detect") {
    const result = detect(root);
    process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, stack: result.stack, routeCount: result.project.routes.length, routeMap: result.project.routes.map(({ route, file, kind, dbCalls, outboundFetches, sequentialAwaits, clientComponents, heavyImports, priority }) => ({ route, file, kind, dbCalls, outboundFetches, sequentialAwaits, clientComponents, heavyImports, priority })) }, null, 2) + "\n");
    return;
  }
  if (["scan", "audit", "fix"].includes(command)) {
    const snapshot = await makeSnapshot(root);
    const ruleFilter = value(args, "--rule");
    const findings = ruleFilter ? snapshot.findings.filter((finding) => finding.family === ruleFilter) : snapshot.findings;
    const limit = args.includes("--all") ? findings.length : 20;
    const output: Record<string, unknown> = {
      product: PRODUCT_NAME,
      stack: snapshot.stack.framework,
      supported: snapshot.stack.supported,
      routeCount: snapshot.routes.length,
      ...(ruleFilter ? { rule: ruleFilter } : {}),
      byRoute: byRoute(findings.slice(0, limit)),
      findings: compactFindings(findings, limit),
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
    const previous = await readSnapshot(root);
    const snapshot = await makeSnapshot(root);
    const diff = diffSnapshots(previous, snapshot);
    await initializeState(root);
    await writeSnapshot(root, snapshot);
    const report = renderReport(snapshot, FAMILIES, CATALOG_ITEMS, diff);
    await writeFile(join(root, `.${PRODUCT_NAME}`, "report.md"), report, "utf8");
    process.stdout.write(JSON.stringify({ product: PRODUCT_NAME, report: `.${PRODUCT_NAME}/report.md`, findings: snapshot.findings.length, fixed: diff.fixed.length, regressions: diff.regressions.length, stale: diff.stale.length }) + "\n");
    return;
  }
  process.stderr.write(`Usage: node scripts/dist/${PRODUCT_NAME}.js [scan|audit|fix|detect|report|recheck|coverage] [--root PATH] [--all] [--ci --fail-on critical,regression]\n`);
  process.exitCode = 2;
}

void main();
