import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { eslintDisableViolations } from "./check-eslint-disable.ts";

const eslintDirective = ["eslint", "disable-next-line"].join("-");

describe("check-eslint-disable", () => {
  it("reports ESLint suppression comments that oxlint would ignore", () => {
    const root = mkdtempSync(path.join(tmpdir(), "eslint-disable-"));
    mkdirSync(path.join(root, "src"));
    writeFileSync(
      path.join(root, "src/example.ts"),
      `// ${eslintDirective} no-await-in-loop\nawait work();\n`,
    );
    expect(eslintDisableViolations(root)).toEqual([
      "src/example.ts:1: ESLint 向けの抑制コメントがあります。Oxlint の抑制は oxlint-disable を使ってください。",
    ]);
  });

  it("allows oxlint-disable comments", () => {
    const root = mkdtempSync(path.join(tmpdir(), "eslint-disable-"));
    mkdirSync(path.join(root, "src"));
    writeFileSync(
      path.join(root, "src/example.ts"),
      "// oxlint-disable-next-line no-await-in-loop -- sequential on purpose\nawait work();\n",
    );
    expect(eslintDisableViolations(root)).toEqual([]);
  });
});
