import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { CommentId } from "#shared/values.ts";
import { renderSurface } from "./comment-surface-test-render";

const question = '{"by":"user","id":"t","on":"api","text":"質問"}\n';
const card = page.getByRole("region", { name: "コメント: 注文API" });
const reply = card.getByRole("textbox", { name: "返信する" });
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
});

afterEach(() => {
  cleanup();
});

async function openThread(setResolved?: (id: CommentId, isResolved: boolean) => void) {
  const surface = await renderSurface(question, setResolved && { setResolved });
  ({ cleanup } = surface);
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await expect.element(card).toBeVisible();
  return surface;
}

const readHeight = (name: string) =>
  card.getByRole("button", { name, exact: true }).element().getBoundingClientRect().height;

it("keeps the buttons the same height, and the ones for the thread away from the ones to send", async () => {
  await openThread();
  const threadButtons = ["解決済みにする", "会話の操作", "コメントを閉じる"];
  const sendButtons = ["ファイルを添付", "後で送る", "送る"];
  await expect
    .poll(() => new Set([...threadButtons, ...sendButtons].map((name) => readHeight(name))))
    .toEqual(new Set([32]));
  const input = reply.element().getBoundingClientRect();
  for (const name of threadButtons) {
    const { bottom } = card.getByRole("button", { name }).element().getBoundingClientRect();
    expect(bottom).toBeLessThan(input.top);
  }
  for (const name of sendButtons) {
    const button = card.getByRole("button", { name, exact: true }).element();
    expect(button.getBoundingClientRect().top).toBeGreaterThanOrEqual(input.bottom);
  }
});

it("moves the focus between resolving and reopening", async () => {
  const setResolved = vi.fn<(id: CommentId, isResolved: boolean) => void>();
  const surface = await openThread(setResolved);
  await card.getByRole("button", { name: "解決済みにする" }).click();
  expect(setResolved).toHaveBeenLastCalledWith("t", true);
  const resolved = `${question}{"by":"user","resolve":"t"}\n`;
  surface.update(resolved);
  const reopen = card.getByRole("button", { name: "未解決に戻す" });
  await expect.element(reopen).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(setResolved).toHaveBeenLastCalledWith("t", false);
  surface.update(`${resolved}{"by":"user","reopen":"t"}\n`);
  await expect.element(card.getByRole("button", { name: "解決済みにする" })).toHaveFocus();
});

it("does not take the focus from the reply when someone else resolves the thread", async () => {
  const surface = await openThread();
  await reply.fill("書きかけ");
  surface.update(`${question}{"by":"ai","resolve":"t"}\n`);
  await expect.element(card.getByText("解決済み", { exact: true })).toBeVisible();
  await expect.element(reply).toHaveFocus();
});

it("closes only the menu with Escape", async () => {
  await openThread();
  await card.getByRole("button", { name: "会話の操作" }).click();
  const remove = page.getByRole("menuitem", { name: "会話を削除" });
  await expect.element(remove).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(remove).not.toBeInTheDocument();
  await expect.element(card).toBeVisible();
});
