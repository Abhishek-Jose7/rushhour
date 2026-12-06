import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { disposeProject, loadProject } from "../src/detect/project.js";

const tempRoots: string[] = [];
function fixtureRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "rushhour-project-"));
  tempRoots.push(root);
  return root;
}

afterEach(() => {
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("source file discovery", () => {
  it("filters dependencies, ignored files and default non-source areas before parsing", () => {
    const root = fixtureRoot();
    mkdirSync(join(root, "src", "app"), { recursive: true });
    mkdirSync(join(root, "src", "app", "(group)", "[id]"), { recursive: true });
    mkdirSync(join(root, "node_modules", "huge-fake-package"), { recursive: true });
    mkdirSync(join(root, "ignored"), { recursive: true });
    mkdirSync(join(root, "tests"), { recursive: true });
    mkdirSync(join(root, "scripts"), { recursive: true });
    writeFileSync(join(root, ".gitignore"), "ignored/\n");
    writeFileSync(join(root, "src", "app", "page.tsx"), "export default function Page(){ return <main />; }\n");
    writeFileSync(join(root, "src", "app", "(group)", "[id]", "page.tsx"), "export default function Detail(){ return <main />; }\n");
    writeFileSync(join(root, "src", "app", "page.test.tsx"), "this is intentionally invalid syntax {{{\n");
    writeFileSync(join(root, "src", "app", ".env.fake.ts"), "this is intentionally invalid syntax {{{\n");
    writeFileSync(join(root, "ignored", "ignored.ts"), "this is intentionally invalid syntax {{{\n");
    writeFileSync(join(root, "tests", "suite.ts"), "this is intentionally invalid syntax {{{\n");
    writeFileSync(join(root, "scripts", "build.ts"), "this is intentionally invalid syntax {{{\n");
    for (let index = 0; index < 1600; index++) {
      writeFileSync(join(root, "node_modules", "huge-fake-package", `generated-${index}.ts`), `export const data${index} = "${"x".repeat(1200)}";\n`);
    }

    const scan = loadProject(root);
    try {
      expect(scan.sourceFiles.map((file) => file.getFilePath().replace(/\\/g, "/")).sort()).toEqual([
        join(root, "src", "app", "(group)", "[id]", "page.tsx"),
        join(root, "src", "app", "page.tsx"),
      ].map((path) => path.replace(/\\/g, "/")).sort());
      expect(scan.routes.map((route) => route.route)).toEqual(["/", "/:param"]);
      expect(scan.warnings).toEqual([]);
    } finally { disposeProject(scan); }
  });

  it("caps discovered source files and gives a partial-scan warning", () => {
    const root = fixtureRoot();
    writeFileSync(join(root, "a.ts"), "export const a = 1;\n");
    writeFileSync(join(root, "b.ts"), "export const b = 2;\n");
    const scan = loadProject(root, { maxFiles: 1 });
    try {
      expect(scan.sourceFiles).toHaveLength(1);
      expect(scan.warnings[0]).toContain("Source file cap (1) reached; scan is partial");
    } finally { disposeProject(scan); }
  });
});
