import { createHash } from "node:crypto";
import type { Finding } from "../rules/types.js";
import { placeNameFromRoute, type PlaceLabels } from "./plain-language.js";

export function findingId(finding: Finding, labels: PlaceLabels = {}): string {
  const fallbackHash = createHash("sha256").update(finding.message.replace(/\s+/g, " ").trim()).digest("hex").slice(0, 24);
  const identity = [
    finding.family,
    placeNameFromRoute(finding.route, labels),
    finding.identity?.enclosingFunction ?? "unknown",
    finding.identity?.normalizedCodeHash ?? fallbackHash,
  ].join("\0");
  return `rh-${createHash("sha256").update(identity).digest("hex").slice(0, 8)}`;
}
