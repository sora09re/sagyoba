import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { findCreatedIdViolations } from "./check-find-created-id.ts";

describe("check-find-created-id", () => {
  it("reports a canvas that defines findCreatedId itself", () => {
    const root = mkdtempSync(path.join(tmpdir(), "find-created-id-"));
    const canvas = path.join(root, "src/pages/studio-page/ui/er-diagram-canvas");
    mkdirSync(canvas, { recursive: true });
    writeFileSync(
      path.join(canvas, "use-er-canvas-commands.ts"),
      "function findCreatedId() {\n  return undefined;\n}\n",
    );
    expect(findCreatedIdViolations(root)).toEqual([
      "src/pages/studio-page/ui/er-diagram-canvas/use-er-canvas-commands.ts:1: 手元の findCreatedId があります。shared/ui/controls/created-id.ts を使ってください。",
    ]);
  });
});
