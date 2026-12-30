import { afterEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import type { InterruptedThread } from "#shared/sync-protocol.ts";
import { AiNameSchema, CommentIdSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { renderSurface } from "./comment-surface-test-render";

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

const thread = CommentIdSchema.parse("t");
const interrupted: readonly InterruptedThread[] = [
  {
    ai: AiNameSchema.parse("Ren"),
    last: thread,
    name: SyncedFileNameSchema.parse("a.mmd"),
    thread,
  },
];
const log = `{"by":"user","id":"t","on":"api","text":"直して"}
{"by":"ai","name":"Ren","read":"t"}`;

it("offers to resume work that was cut off, until someone writes in the thread", async () => {
  const resume = vi.fn<() => void>();
  const surface = await renderSurface(log, { interrupted, resume });
  ({ cleanup } = surface);
  await page
    .getByRole("button", { name: /コメント/u })
    .first()
    .click();
  const button = page.getByRole("button", { name: "作業を再開" });
  await expect.element(page.getByText("Ren の作業が途中で止まりました")).toBeVisible();
  await expect.element(page.getByText("Ren が対応中です")).not.toBeInTheDocument();
  await button.click();
  expect(resume).toHaveBeenCalledExactlyOnceWith("t");
  surface.update(`${log}\n{"by":"user","reply":"t","id":"u","text":"続けて"}`);
  await expect.element(button).not.toBeInTheDocument();
});
