import { createHash } from "node:crypto";
import type { Finding } from "../rules/types.js";

export function findingId(finding: Finding): string {
  const identity = [finding.family, finding.route, finding.evidence.file, finding.evidence.line].join("\0");
  return `rh-${createHash("sha256").update(identity).digest("hex").slice(0, 8)}`;
}
