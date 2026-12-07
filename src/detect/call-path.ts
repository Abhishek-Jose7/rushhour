import { Node, type CallExpression, type SourceFile, type Node as MorphNode } from "ts-morph";

function functionBody(node: MorphNode): MorphNode | undefined {
  if (Node.isFunctionDeclaration(node) || Node.isMethodDeclaration(node) || Node.isArrowFunction(node) || Node.isFunctionExpression(node) || Node.isGetAccessorDeclaration(node) || Node.isSetAccessorDeclaration(node)) return node.getBody();
  if (Node.isVariableDeclaration(node) || Node.isPropertyAssignment(node) || Node.isPropertyDeclaration(node)) {
    const initializer = node.getInitializer();
    if (Node.isArrowFunction(initializer) || Node.isFunctionExpression(initializer)) return initializer.getBody();
  }
  return undefined;
}

export function exportedEntryBodies(file: SourceFile): MorphNode[] {
  return [...file.getExportedDeclarations().values()].flat().map(functionBody).filter((body): body is MorphNode => Boolean(body));
}

function invokedCallback(node: MorphNode): boolean {
  const parent = node.getParent();
  if (!Node.isCallExpression(parent)) return false;
  const name = parent.getExpression().getText().split(".").pop() ?? "";
  if (parent.getExpression() === node) return true;
  return parent.getArguments().includes(node) && /^(map|flatMap|forEach|reduce|reduceRight|filter|some|every|then|catch|finally)$/.test(name);
}

export function callsOnExecutedPath(body: MorphNode): CallExpression[] {
  const calls: CallExpression[] = [];
  const visit = (node: MorphNode, isRoot = false) => {
    if (!isRoot && Node.isFunctionLikeDeclaration(node) && !invokedCallback(node)) return;
    if (Node.isCallExpression(node)) calls.push(node);
    node.forEachChild((child) => visit(child));
  };
  visit(body, true);
  return calls;
}

export function callTargetBodies(call: CallExpression): MorphNode[] {
  const expression = call.getExpression();
  const declarations: MorphNode[] = [];
  // ts-morph resolves this symbol through TypeScript's semantic checker, including imported and injected class methods.
  let symbol = expression.getSymbol();
  if (symbol) {
    symbol = symbol.getAliasedSymbol() ?? symbol;
    declarations.push(...symbol.getDeclarations());
  }
  const bodies = declarations.map(functionBody).filter((body): body is MorphNode => Boolean(body));
  return [...new Map(bodies.map((body) => [`${body.getSourceFile().getFilePath()}:${body.getStart()}`, body])).values()];
}

export function countCallsOnPath(entryBodies: MorphNode[], isTarget: (call: CallExpression) => boolean): number {
  const queue = [...entryBodies];
  const visitedBodies = new Set<string>();
  let count = 0;
  while (queue.length) {
    const body = queue.shift()!;
    const bodyKey = `${body.getSourceFile().getFilePath()}:${body.getStart()}`;
    if (visitedBodies.has(bodyKey)) continue;
    visitedBodies.add(bodyKey);
    for (const call of callsOnExecutedPath(body)) {
      if (isTarget(call)) count++;
      else queue.push(...callTargetBodies(call));
    }
  }
  return count;
}

export function callTargetContains(call: CallExpression, isTarget: (call: CallExpression) => boolean): boolean {
  const queue = callTargetBodies(call);
  const visitedBodies = new Set<string>();
  while (queue.length) {
    const body = queue.shift()!;
    const bodyKey = `${body.getSourceFile().getFilePath()}:${body.getStart()}`;
    if (visitedBodies.has(bodyKey)) continue;
    visitedBodies.add(bodyKey);
    for (const nestedCall of callsOnExecutedPath(body)) {
      if (isTarget(nestedCall)) return true;
      queue.push(...callTargetBodies(nestedCall));
    }
  }
  return false;
}
