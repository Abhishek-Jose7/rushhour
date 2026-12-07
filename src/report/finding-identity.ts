import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { Node, type SourceFile } from "ts-morph";
import type { Finding, FindingIdentity } from "../rules/types.js";

function normalizedHash(code: string): string {
  const normalized = code.replace(/\s+/g, " ").trim();
  return createHash("sha256").update(normalized).digest("hex").slice(0, 24);
}

function functionName(node: Node | undefined): string {
  if (!node) return "unknown";
  if (Node.isConstructorDeclaration(node)) return "constructor";
  if (Node.isFunctionDeclaration(node) || Node.isMethodDeclaration(node) || Node.isGetAccessorDeclaration(node) || Node.isSetAccessorDeclaration(node)) return node.getName() || "callback";
  const parent = node.getParent();
  if (Node.isVariableDeclaration(parent)) return parent.getName();
  if (Node.isPropertyAssignment(parent) || Node.isPropertyDeclaration(parent)) return parent.getName();
  if (Node.isParameterDeclaration(parent)) return parent.getName();
  return "callback";
}

interface SourcePositionIndex {
  text: string;
  lineStarts: number[];
}

function positionIndex(sourceFile: SourceFile): SourcePositionIndex {
  const text = sourceFile.getFullText();
  const lineStarts = [0];
  for (let index = 0; index < text.length; index++) if (text[index] === "\n") lineStarts.push(index + 1);
  return { text, lineStarts };
}

function identityAt(sourceFile: SourceFile, line: number, index: SourcePositionIndex): FindingIdentity {
  const lineStart = index.lineStarts[line - 1] ?? 0;
  const lineEnd = index.text.indexOf("\n", lineStart);
  const lineText = index.text.slice(lineStart, lineEnd < 0 ? index.text.length : lineEnd);
  const firstCodeCharacter = lineText.search(/\S/);
  const character = firstCodeCharacter < 0 ? 0 : firstCodeCharacter;
  let node: Node | undefined;
  try {
    node = sourceFile.getDescendantAtPos(lineStart + character);
  } catch {
    node = undefined;
  }
  while (node && !Node.isStatement(node)) node = node.getParent();
  const statement = node;
  const owner = statement?.getAncestors().find(Node.isFunctionLikeDeclaration);
  const code = statement?.getText() ?? sourceFile.getFullText();
  return { enclosingFunction: functionName(owner), normalizedCodeHash: normalizedHash(code) };
}

export function attachFindingIdentity(findings: Finding[], sourceFiles: SourceFile[], root: string): Finding[] {
  const files = new Map(sourceFiles.map((file) => [resolve(file.getFilePath()), file]));
  const lineCache = new Map<string, FindingIdentity>();
  const indexes = new Map<string, SourcePositionIndex>();
  return findings.map((finding) => {
    const filePath = resolve(root, finding.evidence.file);
    const key = `${filePath}:${finding.evidence.line}`;
    let identity = lineCache.get(key);
    if (!identity) {
      const sourceFile = files.get(filePath);
      if (sourceFile) {
        let index = indexes.get(filePath);
        if (!index) { index = positionIndex(sourceFile); indexes.set(filePath, index); }
        identity = identityAt(sourceFile, finding.evidence.line, index);
      } else identity = { enclosingFunction: "unknown", normalizedCodeHash: normalizedHash(finding.family + " " + finding.message) };
      lineCache.set(key, identity);
    }
    return { ...finding, identity };
  });
}
