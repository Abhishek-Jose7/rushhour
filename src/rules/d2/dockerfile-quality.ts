import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findingAtFile } from "../helpers.js";
import type { RuleDefinition } from "../types.js";

export const dockerfileQualityRule: RuleDefinition = {
  family: "dockerfile-quality",
  tier: 2,
  minEvidence: "config",
  confidence: "medium",
  appliesWhen: (stack) => stack.deploy.includes("Dockerfile"),
  whyItHurts: "Development dependencies in the runtime image increase image size and can slow cold starts and deployments.",
  fixRecipe: "references/rules/dockerfile-quality.md",
  detect(ctx) {
    const dockerfile = join(ctx.root, "Dockerfile");
    const packageFile = join(ctx.root, "package.json");
    if (!existsSync(dockerfile) || !existsSync(packageFile)) return [];
    let hasDevDependencies = false;
    try {
      const packageJson = JSON.parse(readFileSync(packageFile, "utf8")) as { devDependencies?: Record<string, string> };
      hasDevDependencies = Object.keys(packageJson.devDependencies ?? {}).length > 0;
    } catch { return []; }
    if (!hasDevDependencies) return [];
    const text = readFileSync(dockerfile, "utf8");
    const lines = text.split(/\r?\n/);
    const finalFrom = lines.reduce((last, line, index) => /^\s*FROM\b/i.test(line) ? index : last, -1);
    if (finalFrom < 0) return [];
    const stage = lines.slice(finalFrom);
    const installIndex = stage.findIndex((line) => /^\s*RUN\s+npm\s+(?:install|ci)\b/i.test(line));
    const copyModulesIndex = stage.findIndex((line) => /^\s*COPY\s+--from=.+node_modules/i.test(line));
    const runtime = stage.some((line) => /^\s*(?:CMD|ENTRYPOINT)\b/i.test(line));
    const productionInstall = stage.some((line) => /npm\s+(?:install|ci)\b[^\r\n]*(?:--omit=dev|--production)/i.test(line));
    const productionEnvIndex = stage.findIndex((line) => /^\s*ENV\s+NODE_ENV\s*=\s*production\b/i.test(line));
    const prune = stage.some((line) => /npm\s+prune\s+--omit=dev/i.test(line));
    const usesNodeInstall = installIndex >= 0 || copyModulesIndex >= 0;
    const envBeforeInstall = installIndex >= 0 && productionEnvIndex >= 0 && productionEnvIndex < installIndex;
    const evidenceIndex = installIndex >= 0 ? installIndex : copyModulesIndex;
    if (runtime && usesNodeInstall && !productionInstall && !envBeforeInstall && !prune) {
      return [findingAtFile(ctx, this, dockerfile, finalFrom + evidenceIndex + 1, "Runtime image includes development dependencies without a visible production-only install or prune.", "config")];
    }
    return [];
  },
};
