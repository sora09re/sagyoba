import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { copiedFunctionViolations } from "./check-copied-functions.ts";

describe("check-copied-functions", () => {
  it("reports the same top-level function copied into two files", () => {
    const root = mkdtempSync(path.join(tmpdir(), "copied-functions-"));
    const first = path.join(root, "src/entities/flowchart/model");
    const second = path.join(root, "src/pages/studio-page/ui/table");
    mkdirSync(first, { recursive: true });
    mkdirSync(second, { recursive: true });
    const copy =
      'function isObjectRecord(value: unknown) {\n  return typeof value === "object";\n}\n';
    writeFileSync(path.join(first, "flowchart-diagram-validation.ts"), copy);
    writeFileSync(path.join(second, "cell-input.ts"), copy);
    expect(copiedFunctionViolations(root)).toEqual([
      "isObjectRecord が src/entities/flowchart/model/flowchart-diagram-validation.ts:1 と src/pages/studio-page/ui/table/cell-input.ts:1 にあります。1つだけ残して export し、ほかは import してください。",
    ]);
  });
});
