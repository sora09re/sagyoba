import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { byOrder } from "../../../shared/lib/ordered-items";
import { createIndexedDbFileRepository } from "../../../features/studio-file";
import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** スマホで、シーケンス図の操作が下の帯だけでできることを確かめる。 */

const repository = createIndexedDbFileRepository();
const source = [
  "sequenceDiagram",
  "participant A as 利用者",
  "participant B as 窓口",
  "A->>B: 一つ目",
  "B->>A: 二つ目",
  "Note over A: 覚え書き",
  "loop くり返す",
  "A->>B: 三つ目",
  "end",
].join("\n");
let cleanup = () => {};

beforeEach(async () => {
  // 図の一覧が開いている広い画面で取り込んでから、スマホの幅にする。
  await page.viewport(1280, 760);
  await clearDiagrams();
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    matchMedia(query.replace("(pointer: coarse)", "(min-width: 0px)")),
  );
  const container = document.createElement("div");
  container.style.cssText = "height:740px;width:100vw;display:grid";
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
  await importDiagram();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await clearDiagrams();
});

async function clearDiagrams() {
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
}

async function importDiagram() {
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("dialog").getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(3);
  await page.viewport(390, 760);
  await expect.poll(() => document.querySelector(".phone-bar")).not.toBeNull();
}

async function readSavedDiagram(): Promise<SequenceDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "sequence") throw new Error("The sequence diagram was not saved.");
  return diagram;
}

function press(selector: string) {
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`${selector} was not found.`);
  element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

const button = (name: string) => page.getByRole("button", { exact: true, name });
const readPairs = async () =>
  (await readSavedDiagram()).messages.map(
    ({ fromParticipantId, toParticipantId }) => `${fromParticipantId}>${toParticipantId}`,
  );

const readLabels = async () =>
  (await readSavedDiagram()).messages.toSorted(byOrder).map(({ label }) => label);
/** ノートより上にあるメッセージの数。 */
async function countMessagesAboveNote() {
  const diagram = await readSavedDiagram();
  const noteOrder = diagram.extensions?.find(({ kind }) => kind === "note")?.order ?? 0;
  return diagram.messages.filter(({ order }) => order < noteOrder).length;
}

it("connects two participants by pressing them in turn, also by the lifeline", async () => {
  press('.sequence-participant-node[data-participant-id="A"]');
  await button("つなぐ").click();
  await expect.element(page.getByRole("toolbar", { name: "メッセージをつなぐ" })).toBeVisible();
  press('.sequence-participant-node[data-participant-id="B"]');
  await expect
    .element(page.getByRole("textbox", { name: "メッセージをその場で編集" }))
    .toHaveFocus();
  await userEvent.keyboard("新しい連絡{Enter}");
  await expect.poll(readPairs).toEqual(["A>B", "B>A", "A>B", "A>B"]);

  press('.sequence-participant-node[data-participant-id="B"]');
  await button("つなぐ").click();
  await userEvent.click(page.elementLocator(lifeline("A")), { position: { x: 9, y: 60 } });
  await expect.poll(readPairs).toEqual(["A>B", "B>A", "A>B", "A>B", "B>A"]);
});

function lifeline(id: string): Element {
  const element = document.querySelector(`.sequence-lifeline-hit[data-participant-id="${id}"]`);
  if (element === null) throw new Error("The lifeline was not found.");
  return element;
}

it("stops connecting when the person cancels or presses an empty place", async () => {
  press('.sequence-participant-node[data-participant-id="A"]');
  await button("つなぐ").click();
  await button("やめる").click();
  press('.sequence-participant-node[data-participant-id="B"]');
  await button("つなぐ").click();
  press(".sequence-canvas-background");
  await expect.element(page.getByRole("toolbar", { name: "シーケンス図操作" })).toBeVisible();
  press('.sequence-participant-node[data-participant-id="A"]');
  await expect.element(button("つなぐ")).toBeVisible();
  expect((await readSavedDiagram()).messages).toHaveLength(3);
});

it("reorders messages, notes and participants with large buttons inside the screen", async () => {
  press(".sequence-message");
  const bar = page.getByRole("toolbar", { name: "選んだものの操作" });
  await expect.element(bar).toBeVisible();
  expect(document.querySelector(".sequence-selection-toolbar")).toBeNull();
  for (const item of bar.element().querySelectorAll(".phone-bar-action")) {
    const box = item.getBoundingClientRect();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.right).toBeLessThanOrEqual(390);
  }
  await expect.element(button("上へ")).toBeDisabled();
  await button("下へ").click();
  await expect.poll(readLabels).toEqual(["二つ目", "一つ目", "三つ目"]);

  press(".sequence-note");
  await expect.poll(countMessagesAboveNote).toBe(2);
  await button("上へ").click();
  await expect.poll(countMessagesAboveNote).toBe(1);

  press('.sequence-participant-node[data-participant-id="A"]');
  await button("右へ").click();
  await expect
    .poll(async () => (await readSavedDiagram()).participants.toSorted(byOrder).map(({ id }) => id))
    .toEqual(["B", "A"]);
});

it("changes the arrow, and deletes from the bar", async () => {
  press(".sequence-message");
  await userEvent.selectOptions(page.getByRole("combobox", { name: "矢印の種類" }), "async");
  await expect.poll(async () => (await readSavedDiagram()).messages[0]?.type).toBe("async");
  await button("削除").click();
  await expect.poll(async () => (await readSavedDiagram()).messages.length).toBe(2);
  await expect.element(page.getByRole("toolbar", { name: "シーケンス図操作" })).toBeVisible();
  await button("元に戻す").click();
  await expect.poll(async () => (await readSavedDiagram()).messages.length).toBe(3);
});

it("adds a message right below the selected one from the bar", async () => {
  press(".sequence-message");
  await button("ほかの操作").click();
  await page.getByRole("menuitem", { name: "すぐ下にメッセージを追加" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "メッセージをその場で編集" }))
    .toHaveFocus();
  await userEvent.keyboard("間に入れる{Enter}");
  await expect.poll(readLabels).toEqual(["一つ目", "間に入れる", "二つ目", "三つ目"]);
});
