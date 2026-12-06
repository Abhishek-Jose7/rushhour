import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AppStack } from "./types.js";

function packageNames(root: string): Set<string> {
  const path = join(root, "package.json");
  if (!existsSync(path)) return new Set();
  try {
    const pkg = JSON.parse(readFileSync(path, "utf8")) as Record<string, Record<string, string>>;
    return new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
  } catch {
    return new Set();
  }
}

export function detectStack(root: string): AppStack {
  const deps = packageNames(root);
  const next = deps.has("next");
  const react = deps.has("react") || next;
  const prisma = deps.has("prisma") || deps.has("@prisma/client");
  const drizzle = [...deps].some((dep) => dep.startsWith("drizzle-orm"));
  const files = ["vercel.json", "Dockerfile", "docker-compose.yml", "docker-compose.yaml", "fly.toml", "wrangler.toml", "wrangler.jsonc"];
  const deploy = files.filter((file) => existsSync(join(root, file)));
  const aiSdk = [...deps].filter((dep) => ["ai", "@ai-sdk/openai", "@ai-sdk/anthropic", "@anthropic-ai/sdk", "openai"].includes(dep));
  const dbHostHints: string[] = [];
  let database: AppStack["database"] = "unknown";
  const prismaSchema = join(root, "prisma", "schema.prisma");
  if (existsSync(prismaSchema)) {
    const text = readFileSync(prismaSchema, "utf8");
    const provider = text.match(/provider\s*=\s*["']([^"']+)["']/)?.[1];
    database = provider === "postgresql" ? "postgres" : provider ? "other" : "unknown";
    const directUrl = text.match(/url\s*=\s*["']([^"']+)["']/)?.[1];
    if (directUrl) {
      try {
        const hostname = new URL(directUrl).hostname.toLowerCase();
        const vendor = hostname.includes("neon.tech") ? "Neon" : hostname.includes("supabase.co") ? "Supabase" : hostname.includes("amazonaws.com") ? "AWS-hosted Postgres" : "Postgres host configured in Prisma schema";
        dbHostHints.push(vendor);
      } catch { dbHostHints.push("Prisma database URL configured; host could not be classified"); }
    } else if (/url\s*=\s*env\(/.test(text)) dbHostHints.push("Prisma URL is sourced from the environment; values are not read");
  }
  if (deps.has("pg") || deps.has("postgres") || deps.has("@neondatabase/serverless")) database = "postgres";
  if (deps.has("pg") || deps.has("postgres")) dbHostHints.push("Postgres driver dependency");
  if (deps.has("@neondatabase/serverless")) dbHostHints.push("Neon serverless driver");
  if (deps.has("@supabase/supabase-js")) dbHostHints.push("Supabase client dependency");
  if (deps.has("@vercel/postgres")) dbHostHints.push("Vercel Postgres driver");
  const composePath = ["docker-compose.yml", "docker-compose.yaml"].map((file) => join(root, file)).find(existsSync);
  if (composePath) {
    const compose = readFileSync(composePath, "utf8");
    const services = [...compose.matchAll(/^\s{2}(postgres|database|db|neon|supabase)\s*:/gim)].map((match) => match[1].toLowerCase());
    if (services.length) dbHostHints.push(`Docker Compose service: ${[...new Set(services)].sort().join(", ")}`);
  }
  const hints = next ? ["Next.js App Router and pages routes are inspected"] : react ? ["React source is inspected"] : ["Unsupported stack: framework-specific rules are disabled"];
  return {
    supported: react,
    framework: next ? "next" : react ? "react" : "unsupported",
    orm: prisma ? "prisma" : drizzle ? "drizzle" : "none",
    database,
    deploy,
    aiSdk,
    dbHostHints: [...new Set(dbHostHints)].sort(),
    hints,
  };
}
