import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { awaitInLoopViolations } from "./check-await-in-loop.ts";

describe("check-await-in-loop", () => {
  it("reports a loop that suppresses waiting in order", () => {
    const root = mkdtempSync(path.join(tmpdir(), "await-in-loop-"));
    const folder = path.join(root, "server/src");
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      path.join(folder, "watch.ts"),
      "for (const name of names) {\n  // oxlint-disable-next-line no-await-in-loop\n  await read(name);\n}\n",
    );
    expect(awaitInLoopViolations(root)).toEqual([
      "server/src/watch.ts:2: no-await-in-loop を抑制しています。shared/in-order.ts の順に待つ関数を使ってください。",
    ]);
  });
});
