import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { byOrderViolations } from "./check-by-order.ts";

describe("check-by-order", () => {
  it("reports an inline order comparator", () => {
    const root = mkdtempSync(path.join(tmpdir(), "by-order-"));
    const model = path.join(root, "src/entities/flowchart/model");
    mkdirSync(model, { recursive: true });
    writeFileSync(
      path.join(model, "sequence-diagram.ts"),
      "items.toSorted((left, right) => left.order - right.order);\n",
    );
    expect(byOrderViolations(root)).toEqual([
      "src/entities/flowchart/model/sequence-diagram.ts:1: order の直接比較があります。byOrder を使ってください。",
    ]);
  });

  it("allows order comparison inside shared/lib/diagram-core/ordered-items.ts", () => {
    const root = mkdtempSync(path.join(tmpdir(), "by-order-"));
    const core = path.join(root, "src/shared/lib/diagram-core");
    mkdirSync(core, { recursive: true });
    writeFileSync(
      path.join(core, "ordered-items.ts"),
      "export const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;\n",
    );
    expect(byOrderViolations(root)).toEqual([]);
  });
});
