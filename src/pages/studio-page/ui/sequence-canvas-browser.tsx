import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { byOrder } from "../../../shared/lib/ordered-items";
import { createIndexedDbFileRepository } from "../../../features/studio-file";
import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();
const longLabel = "ログイン画面でメールアドレスとパスワードを入力して送信する";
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

async function readSavedDiagram(): Promise<SequenceDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);

  if (diagram?.type !== "sequence") {
    throw new Error("The sequence diagram was not saved.");
  }

  return diagram;
}

function query(selector: string): Element {
  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`${selector} was not found.`);
  }

  return element;
}

function queryMessageLabel(): SVGTextElement {
  const label = query(".sequence-message-label");

  if (!(label instanceof SVGTextElement)) {
    throw new TypeError("The message label is not SVG text.");
  }

  return label;
}

function queryAll(selector: string): Element[] {
  return [...document.querySelectorAll(selector)];
}

function lifelineXs(): number[] {
  return queryAll(".sequence-lifeline").map((line) => Number(line.getAttribute("x1")));
}

async function typeAndEnter(text: string) {
  await userEvent.keyboard(text);
  await userEvent.keyboard("{Enter}");
}

it("widens the canvas for a long message and shows the controls only for the selected message", async () => {
  expect(document.querySelector("[aria-label='矢印の種類']")).toBeNull();

  await userEvent.dblClick(page.elementLocator(query(".sequence-message-label")));
  await expect
    .element(page.getByRole("textbox", { name: "メッセージをその場で編集" }))
    .toHaveFocus();
  await typeAndEnter(longLabel);
  await expect.poll(async () => (await readSavedDiagram()).messages[0]?.label).toBe(longLabel);

  const label = queryMessageLabel();
  const [firstX = 0, secondX = 0] = lifelineXs();
  expect(secondX - firstX).toBeGreaterThan(label.getBBox().width);

  await userEvent.click(page.elementLocator(label));
  const arrowSelect = page.getByRole("combobox", { name: "矢印の種類" });
  await expect.element(arrowSelect).toBeVisible();
  await userEvent.selectOptions(arrowSelect, "async");
  await expect.poll(async () => (await readSavedDiagram()).messages[0]?.type).toBe("async");

  await userEvent.keyboard("{Escape}");
  await expect.element(arrowSelect).not.toBeInTheDocument();
});

it("adds a participant with the plus button and a message by dragging between lifelines", async () => {
  await page.getByRole("button", { name: "参加者を追加", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "参加者名をその場で編集" })).toHaveFocus();
  await typeAndEnter("データベース");
  await expect
    .poll(async () =>
      (await readSavedDiagram()).participants.map((participant) => participant.label),
    )
    .toEqual(["利用者", "システム", "データベース"]);

  const [, systemLifeline, databaseLifeline] = queryAll(".sequence-lifeline-hit");
  await userEvent.dragAndDrop(
    page.elementLocator(systemLifeline),
    page.elementLocator(databaseLifeline),
  );
  await expect
    .element(page.getByRole("textbox", { name: "メッセージをその場で編集" }))
    .toHaveFocus();
  await typeAndEnter("ユーザーを検索する");

  await expect
    .poll(async () => {
      const diagram = await readSavedDiagram();
      const [, system, database] = diagram.participants;

      return (
        diagram.messages
          .filter((message) => message.label === "ユーザーを検索する")
          .map((message) => [message.fromParticipantId, message.toParticipantId])
          .join() === [system?.id, database?.id].join()
      );
    })
    .toBe(true);
});

it("edits a new note in place and deletes the selected message with the Delete key", async () => {
  await page.getByRole("button", { name: "ノートを追加" }).click();
  await expect.element(page.getByRole("textbox", { name: "ノートをその場で編集" })).toHaveFocus();
  await typeAndEnter(
    "パスワードはハッシュ化して比較し、失敗が5回を超えたらアカウントを一時ロックする",
  );
  await expect
    .poll(async () => (await readSavedDiagram()).extensions?.[0]?.label)
    .toBe("パスワードはハッシュ化して比較し、失敗が5回を超えたらアカウントを一時ロックする");

  await userEvent.click(page.elementLocator(queryAll(".sequence-message-label")[1]));
  await expect.element(page.getByRole("toolbar", { name: "メッセージの操作" })).toBeVisible();
  await userEvent.keyboard("{Delete}");
  await expect
    .poll(async () => (await readSavedDiagram()).messages.map((message) => message.label))
    .toEqual(["リクエスト"]);
});

const readLabels = async () =>
  (await readSavedDiagram()).messages.toSorted(byOrder).map(({ label }) => label);

it("adds a message right below the selected one, and at the end without a selection", async () => {
  const addButton = page.getByRole("button", { name: "メッセージを追加", exact: true });
  const [first = "", second = ""] = await readLabels();

  await userEvent.click(page.elementLocator(query(".sequence-message-label")));
  await addButton.click();
  await expect
    .element(page.getByRole("textbox", { name: "メッセージをその場で編集" }))
    .toHaveFocus();
  await typeAndEnter("間に入れる");
  await expect.poll(readLabels).toEqual([first, "間に入れる", second]);

  await expect
    .element(page.getByRole("textbox", { name: "メッセージをその場で編集" }))
    .not.toBeInTheDocument();
  const arrowSelect = page.getByRole("combobox", { name: "矢印の種類" });
  await expect.element(arrowSelect).toBeVisible();
  query(".sequence-canvas-background").dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(arrowSelect).not.toBeInTheDocument();
  await addButton.click();
  await typeAndEnter("最後に入れる");
  await expect.poll(readLabels).toEqual([first, "間に入れる", second, "最後に入れる"]);
});
