import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { canvasKeyDownViolations } from "./check-canvas-keydown.ts";

describe("check-canvas-keydown", () => {
  it("reports a canvas that suppresses the noninteractive section key handler", () => {
    const root = mkdtempSync(path.join(tmpdir(), "canvas-keydown-"));
    const canvas = path.join(root, "src/pages/studio-page/ui/flowchart-canvas");
    mkdirSync(canvas, { recursive: true });
    writeFileSync(
      path.join(canvas, "flowchart-canvas.tsx"),
      `export function FlowchartCanvas() {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section onKeyDown={() => undefined} />
  );
}
`,
    );
    expect(canvasKeyDownViolations(root)).toEqual([
      "src/pages/studio-page/ui/flowchart-canvas/flowchart-canvas.tsx:3: キャンバスのキー操作で a11y の抑制を使っています。useCanvasKeyDown でキーを受け取り、section に onKeyDown を置かないでください。",
      "src/pages/studio-page/ui/flowchart-canvas/flowchart-canvas.tsx: section に onKeyDown があります。useCanvasKeyDown を使ってください。",
    ]);
  });
});
