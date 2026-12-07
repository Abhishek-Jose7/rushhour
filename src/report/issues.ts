import type { Finding } from "../rules/types.js";
import { findingId } from "./finding-id.js";
import { placeNameFromRoute, type PlaceLabels } from "./plain-language.js";

export interface FindingIssue {
  id: string;
  family: string;
  place: string;
  file: string;
  representative: Finding;
  locations: Finding[];
}

export function issueGroupKey(finding: Finding, labels: PlaceLabels = {}): string {
  return JSON.stringify([finding.family, placeNameFromRoute(finding.route, labels), finding.evidence.file]);
}

function importance(finding: Finding): number {
  const severity = finding.severity === "critical" ? 4 : finding.severity === "high" ? 3 : finding.severity === "medium" ? 2 : 1;
  const confidence = finding.confidence === "high" ? 3 : finding.confidence === "medium" ? 2 : 1;
  return severity * confidence;
}

export function groupFindingsIntoIssues(findings: Finding[], labels: PlaceLabels = {}): FindingIssue[] {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    if (finding.family === "budgets-and-ci") continue;
    const key = issueGroupKey(finding, labels);
    const group = groups.get(key);
    if (group) group.push(finding);
    else groups.set(key, [finding]);
  }

  return [...groups.values()].map((locations) => {
    const ordered = [...locations].sort((a, b) => importance(b) - importance(a) || findingId(a, labels).localeCompare(findingId(b, labels)));
    const representative = ordered[0]!;
    return {
      id: findingId(representative, labels),
      family: representative.family,
      place: placeNameFromRoute(representative.route, labels),
      file: representative.evidence.file,
      representative,
      locations: [...locations].sort((a, b) => a.evidence.line - b.evidence.line),
    };
  });
}
