import type { AppStack, RouteInventory } from "../detect/types.js";
import type { CatalogItem, Family } from "../catalog/types.js";
import type { Project, SourceFile } from "ts-morph";

export type EvidenceLevel = "static" | "config";
export type Confidence = "high" | "medium" | "low";
export type Severity = "critical" | "high" | "medium" | "info";

export interface ScaleContext {
  expectedUsers: number | null;
  targetRps: number | null;
}

export interface Evidence {
  file: string;
  line: number;
  hash: string;
}

export interface FindingIdentity {
  enclosingFunction: string;
  normalizedCodeHash: string;
}

export interface Finding {
  ruleId: string;
  family: string;
  tier: 1 | 2 | 3;
  severity: Severity;
  confidence: Confidence;
  evidenceLevel: EvidenceLevel;
  evidence: Evidence;
  identity?: FindingIdentity;
  route: string;
  message: string;
  whyItHurts: string;
}

export interface RuleContext {
  root: string;
  stack: AppStack;
  project: Project;
  sourceFiles: SourceFile[];
  routes: RouteInventory[];
  sourceRoutes?: Map<string, string[]>;
  items: CatalogItem[];
}

export interface RuleDefinition {
  family: string;
  tier: 1 | 2 | 3;
  planned?: boolean;
  minEvidence: EvidenceLevel;
  confidence: Confidence;
  appliesWhen: (stack: AppStack, scale: ScaleContext) => boolean;
  detect: (ctx: RuleContext) => Finding[];
  whyItHurts: string;
  fixRecipe: string;
}

export interface RuleModule {
  family: Family;
  rule?: RuleDefinition;
}
