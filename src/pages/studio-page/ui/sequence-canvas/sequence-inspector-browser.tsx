import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await createSequenceDiagram();
});

afterEach(() => {
  cleanup();
});

async function createSequenceDiagram() {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("dialog").getByRole("radio", { name: "シーケンス図" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "作成" }).click();
  // 閉じる途中の小窓の見本にも同じ文字があるので、消えるまで待つ。
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(2);
}

const panel = page.getByRole("region", { name: "選んだものの編集" });
const field = (name: string) => panel.getByRole("textbox", { name, exact: true });
const edit = () => page.getByRole("button", { name: "選んだものを編集する" }).click();

const readLabels = () =>
  [...document.querySelectorAll(".sequence-message-label")].map(({ textContent }) => textContent);

function at(selector: string, index = 0) {
  const element = document.querySelectorAll(selector)[index];

  if (element === undefined) {
    throw new Error(`${selector} was not found.`);
  }

  return page.elementLocator(element);
}

it("opens the fields only when asked, follows the selection, and closes without one", async () => {
  await userEvent.click(at(".sequence-message-label"));
  await expect.element(panel).not.toBeInTheDocument();
  await edit();
  await expect.element(field("ラベル")).toHaveValue("リクエスト");
  await expect.element(field("ラベル")).toHaveFocus();

  await userEvent.click(at(".sequence-message-label", 1));
  await expect.element(field("ラベル")).toHaveValue("レスポンス");

  // 選択肢の一覧を閉じる Escape では、欄を残す。
  const arrow = panel.getByRole("combobox", { name: "矢印" });
  await arrow.click();
  await expect.element(arrow).toHaveAttribute("aria-expanded", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(arrow).toHaveAttribute("aria-expanded", "false");
  await expect.element(panel).toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(panel).not.toBeInTheDocument();
});

it.each([
  { name: "another message", selector: ".sequence-message-label", index: 1, y: 5 },
  { name: "a participant", selector: ".sequence-participant-node-top", index: 0, y: 5 },
  { name: "a lifeline", selector: ".sequence-lifeline-hit", index: 0, y: 200 },
])("keeps the text being typed when $name is pressed", async ({ index, selector, y }) => {
  await userEvent.click(at(".sequence-message-label"));
  await edit();
  await userEvent.fill(field("ラベル"), "書きかけ");
  await userEvent.click(at(selector, index), { position: { x: 5, y } });
  await expect.poll(readLabels).toEqual(["書きかけ", "レスポンス"]);
});

it("keeps the selection after undo, and closes after a deletion", async () => {
  await userEvent.click(at(".sequence-message-label"));
  await edit();
  await userEvent.fill(field("ラベル"), "直した");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readLabels).toEqual(["直した", "レスポンス"]);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(readLabels).toEqual(["リクエスト", "レスポンス"]);
  await expect.element(field("ラベル")).toHaveValue("リクエスト");

  await panel.getByRole("button", { name: "メッセージを削除" }).click();
  await expect.poll(readLabels).toEqual(["レスポンス"]);
  await expect.element(panel).not.toBeInTheDocument();
});

it("shows the fields of a participant, a note and a frame", async () => {
  await userEvent.click(at(".sequence-participant-node-top"));
  await edit();
  await expect.element(field("参加者名")).toHaveValue("利用者");
  await expect.element(panel.getByRole("button", { name: "参加者を削除" })).toBeDisabled();

  await page.getByRole("button", { name: "ノートを追加" }).click();
  await userEvent.keyboard("{Enter}");
  await expect.element(panel.getByRole("heading", { name: "ノート" })).toBeVisible();

  await userEvent.click(at(".sequence-message-label"));
  await userEvent.keyboard("{Control>}g{/Control}");
  await userEvent.keyboard("{Enter}");
  await expect.element(panel.getByRole("heading", { name: "Loop" })).toBeVisible();
  await panel.getByRole("button", { name: "Loopを削除" }).click();
  await expect.element(panel).not.toBeInTheDocument();
  expect(readLabels()).toEqual(["リクエスト", "レスポンス"]);
});

it("adds and removes the time a participant is working", async () => {
  await userEvent.click(at(".sequence-participant-node-top", 1));
  await edit();
  await panel.getByRole("button", { name: "処理中の期間を追加" }).click();
  await panel.getByRole("combobox", { name: "枠に含めるメッセージ" }).click();
  await page.getByRole("option", { name: "1. リクエスト" }).click();
  await expect.poll(() => document.querySelectorAll(".sequence-activation").length).toBe(1);
  await panel.getByRole("button", { name: "処理中の期間を削除" }).click();
  await expect.poll(() => document.querySelectorAll(".sequence-activation").length).toBe(0);
  expect(readLabels()).toEqual(["リクエスト", "レスポンス"]);
});

it("shows the message numbers from the toolbar", async () => {
  const numbers = page.getByRole("button", { name: "番号を表示" });
  await numbers.click();
  await expect.element(numbers).toHaveAttribute("aria-pressed", "true");
});
