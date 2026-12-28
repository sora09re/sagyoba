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

describe("check-src-cycles: cycles", () => {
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

  it("resolves @/* path aliases from tsconfig.app.json when detecting cycles", () => {
    withProject(
      {
        "tsconfig.app.json": JSON.stringify({
          compilerOptions: {
            module: "esnext",
            moduleResolution: "bundler",
            paths: { "@/*": ["./src/*"] },
          },
        }),
        "src/shared/a.ts": 'import type { B } from "@/shared/b";\nexport type A = { b?: B };\n',
        "src/shared/b.ts": 'import type { A } from "@/shared/a";\nexport type B = { a?: A };\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([
          "循環依存があります: src/shared/a.ts -> src/shared/b.ts -> src/shared/a.ts",
        ]);
      },
    );
  });
});

describe("check-src-cycles: entity and test boundaries", () => {
  it("reports UI package imports inside entities model and @x, while allowing entities ui", () => {
    withProject(
      {
        "src/entities/sample/model/ops.ts": "export const value = 1;\n",
        "src/entities/sample/model/view.ts":
          'import { useState } from "react";\nexport const f = useState;\n',
        "src/entities/sample/@x/other.ts":
          'import { Button } from "@mantine/core";\nexport const b = Button;\n',
        "src/entities/sample/ui/card.tsx":
          'import { useState } from "react";\nimport { value } from "../model/ops";\nexport const Card = () => [useState, value];\n',
        "src/entities/sample/index.ts":
          'export { value } from "./model/ops";\nexport { Card } from "./ui/card";\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([
          "src/entities/sample/@x/other.ts: entities の model/@x から UI パッケージ @mantine/core を参照できません。",
          "src/entities/sample/model/view.ts: entities の model/@x から UI パッケージ react を参照できません。",
        ]);
      },
    );
  });

  it("reports imports from entities model or @x into entities ui", () => {
    withProject(
      {
        "src/entities/sample/ui/card.tsx": "export const Card = () => null;\n",
        "src/entities/sample/model/ops.ts":
          'import { Card } from "../ui/card";\nexport const c = Card;\n',
      },
      (root) => {
        expect(srcCycleViolations(root)).toEqual([
          "src/entities/sample/model/ops.ts: entities の model/@x から ui (src/entities/sample/ui/card.tsx) を参照できません。",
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
