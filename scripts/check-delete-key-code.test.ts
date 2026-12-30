import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { deleteKeyCodeViolations } from "./check-delete-key-code.ts";

describe("check-delete-key-code", () => {
  it("reports a canvas that disables the React Flow delete key itself", () => {
    const root = mkdtempSync(path.join(tmpdir(), "delete-key-"));
    const canvas = path.join(root, "src/pages/studio-page/ui/er-diagram-canvas");
    mkdirSync(canvas, { recursive: true });
    writeFileSync(
      path.join(canvas, "er-diagram-canvas.tsx"),
      "<ReactFlow deleteKeyCode={null} />\n",
    );
    expect(deleteKeyCodeViolations(root)).toEqual([
      "src/pages/studio-page/ui/er-diagram-canvas/er-diagram-canvas.tsx:1: deleteKeyCode={null} があります。canvasViewProps.deleteKeyCode を使ってください。",
    ]);
  });
});
