import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { srcCycleViolations } from "./check-src-cycles.ts";

function withProject(files: Record<string, string>, run: (root: string) => void): void {
  const root = mkdtempSync(path.join(tmpdir(), "src-cycles-"));
  try {
    for (const [relativePath, content] of Object.entries(files)) {
      const fullPath = path.join(root, relativePath);
      mkdirSync(path.dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content);
    }
    run(root);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
}

describe("check-src-cycles", () => {
  it("allows acyclic modules and ignores test files", () => {
    withProject(
      {
        "src/entities/sample/model/types.ts": "export type Sample = { readonly id: string };\n",
        "src/entities/sample/model/ops.ts":
          'import type { Sample } from "./types";\nexport const readId = (s: Sample) => s.id;\n',
        "src/entities/sample/model/ops.test.ts":
          'import { useState } from "react";\nexport const x = useState;\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([]);
      },
    );
  });

  it("reports cyclic imports across production files", () => {
    withProject(
      {
        "src/pages/demo/a.ts": 'import type { B } from "./b";\nexport type A = { b?: B };\n',
        "src/pages/demo/b.ts": 'import type { A } from "./a";\nexport type B = { a?: A };\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([
          "循環依存があります: src/pages/demo/a.ts -> src/pages/demo/b.ts -> src/pages/demo/a.ts",
        ]);
      },
    );
  });

  it("reports UI package imports inside entities", () => {
    withProject(
      {
        "src/entities/sample/model/view.ts":
          'import { useState } from "react";\nexport const f = useState;\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([
          "src/entities/sample/model/view.ts: entities から UI パッケージ react を参照できません。",
        ]);
      },
    );
  });

  it("reports production imports of test files", () => {
    withProject(
      {
        "src/pages/demo/helper.test.ts": "export const fixture = 1;\n",
        "src/pages/demo/main.ts":
          'import { fixture } from "./helper.test";\nexport const v = fixture;\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([
          "src/pages/demo/main.ts: 実装からテスト src/pages/demo/helper.test.ts を参照できません。",
        ]);
      },
    );
  });
});
