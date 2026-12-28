import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  createIndexedDbFileRepository,
  generateDiagramMermaid,
} from "../../../features/studio-file";
import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/**
 * 参加者が4人のシーケンス図で、ノートの置き場所（対象の参加者、左・上・右、またがる幅）と、
 * 離れた参加者どうしのメッセージを囲む枠の幅を、キャンバスの上だけで直せることを確かめる。
 */

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1500, 900);
  // 前のテストで隠した図の一覧を、表示に戻しておく。
  localStorage.clear();
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1480px;display:grid";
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
  await createSequenceDiagramWithFourParticipants();
});

afterEach(() => {
  cleanup();
  // 隠した図の一覧を、ほかのテストのために表示に戻す。
  localStorage.clear();
});

async function createSequenceDiagramWithFourParticipants() {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("dialog").getByRole("radio", { name: "シーケンス図" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "作成" }).click();
  // 閉じる途中の小窓の見本にも同じ文字があるので、消えるまで待つ。
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(2);

  await addParticipant(3);
  await addParticipant(4);
  // 右の参加者までキャンバスに収まるように、図の一覧を隠す。
  await page.getByRole("button", { name: "メニューを隠す" }).click();
}

async function addParticipant(count: number) {
  await page.getByRole("button", { name: "参加者を右端に追加" }).click();
  await userEvent.keyboard("{Escape}");
  await expect.poll(async () => (await readSavedDiagram()).participants.length).toBe(count);
}

async function readSavedDiagram(): Promise<SequenceDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);

  if (diagram?.type !== "sequence") {
    throw new Error("The sequence diagram was not saved.");
  }

  return diagram;
}

async function readNote() {
  const note = (await readSavedDiagram()).extensions?.find(
    (extension) => extension.kind === "note",
  );

  return [note?.notePlacement, note?.participantId, note?.secondParticipantId];
}

function find(selector: string): Element {
  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`${selector} was not found.`);
  }

  return element;
}

function lifelineX(index: number): number {
  const rect = document.querySelectorAll(".sequence-lifeline-hit")[index]?.getBoundingClientRect();

  if (rect === undefined) {
    throw new Error(`The lifeline ${String(index)} was not found.`);
  }

  return rect.left + rect.width / 2;
}

/** 画面上の位置へ、要素をドラッグする（キャンバスの背景を基準にして離す）。 */
async function dragTo(source: Element, clientX: number, clientY: number) {
  const background = find(".sequence-canvas-background");
  const rect = background.getBoundingClientRect();

  // ドラッグ中に出る重ねの図形が背景を覆うので、離す位置の当たり判定を待たない。
  await userEvent.dragAndDrop(page.elementLocator(source), page.elementLocator(background), {
    force: true,
    targetPosition: { x: clientX - rect.left, y: clientY - rect.top },
  });
}

async function addNote() {
  await page.getByRole("button", { name: "ノートを追加" }).click();
  await userEvent.keyboard("{Escape}");
  await expect.poll(readNote).toEqual(["over", "participant_1", "participant_2"]);
}

function noteBox(): DOMRect {
  return find(".sequence-note > rect").getBoundingClientRect();
}

it("moves a spanning note sideways to other participants by dragging it", async () => {
  await addNote();
  const box = noteBox();
  const shift = (lifelineX(2) + lifelineX(3)) / 2 - (box.left + box.width / 2);

  await dragTo(find(".sequence-note > rect"), box.left + box.width / 2 + shift, box.top + 20);

  await expect.poll(readNote).toEqual(["over", "participant_3", "participant_4"]);
});

it("switches a note to the left or right with the toolbar, then stretches it with its edge", async () => {
  await addNote();
  await userEvent.click(page.elementLocator(find(".sequence-note > rect")));
  await page.getByRole("button", { name: "参加者の右に置く" }).click();
  await expect.poll(readNote).toEqual(["right-of", "participant_2", undefined]);

  await page.getByRole("button", { name: "参加者の左に置く" }).click();
  // 対象の参加者は変えずに、左へ置き直す。
  await expect.poll(readNote).toEqual(["left-of", "participant_2", undefined]);

  // 選んだまま、右端のつまみを4人目の生命線まで伸ばす。
  const grip = find('.sequence-note-resize-handle[data-edge="right"] .sequence-note-resize-grip');
  const gripRect = grip.getBoundingClientRect();

  await dragTo(grip, lifelineX(3) + 10, gripRect.top + gripRect.height / 2);
  await expect.poll(readNote).toEqual(["over", "participant_2", "participant_4"]);

  // 左端を3人目まで縮める。
  await userEvent.click(page.elementLocator(find(".sequence-note > rect")));
  const leftGrip = find(
    '.sequence-note-resize-handle[data-edge="left"] .sequence-note-resize-grip',
  );
  const leftRect = leftGrip.getBoundingClientRect();

  await dragTo(leftGrip, lifelineX(2) - 10, leftRect.top + leftRect.height / 2);
  await expect.poll(readNote).toEqual(["over", "participant_3", "participant_4"]);

  await expect
    .poll(async () => generateDiagramMermaid(await readSavedDiagram()))
    .toContain("Note over participant_3,participant_4: 補足");
});

it("puts a single-participant note to the side of a far lifeline when dragged there", async () => {
  await addNote();
  await userEvent.click(page.elementLocator(find(".sequence-note > rect")));
  const leftGrip = find(
    '.sequence-note-resize-handle[data-edge="left"] .sequence-note-resize-grip',
  );
  const leftRect = leftGrip.getBoundingClientRect();

  await dragTo(leftGrip, lifelineX(1), leftRect.top + leftRect.height / 2);
  await expect.poll(readNote).toEqual(["over", "participant_2", undefined]);

  const box = noteBox();

  await dragTo(find(".sequence-note > rect"), lifelineX(3) + 80, box.top + 20);
  await expect.poll(readNote).toEqual(["right-of", "participant_4", undefined]);
});

it("draws a frame wide enough to cover a message between participants that are far apart", async () => {
  await userEvent.dragAndDrop(
    page.elementLocator(find('.sequence-lifeline-hit[data-participant-id="participant_1"]')),
    page.elementLocator(find('.sequence-lifeline-hit[data-participant-id="participant_4"]')),
  );
  await expect.poll(async () => (await readSavedDiagram()).messages.length).toBe(3);
  await userEvent.keyboard("{Escape}");
  const created = (await readSavedDiagram()).messages.at(-1);

  expect([created?.fromParticipantId, created?.toParticipantId]).toEqual([
    "participant_1",
    "participant_4",
  ]);
  await userEvent.click(
    page.elementLocator(find(`[data-message-id="${String(created?.id)}"] .sequence-message-label`)),
  );
  await userEvent.keyboard("{Control>}g{/Control}");
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => document.querySelectorAll(".sequence-fragment").length).toBe(1);

  const frame = find(".sequence-fragment-frame").getBoundingClientRect();

  expect(frame.left).toBeLessThan(lifelineX(0));
  expect(frame.right).toBeGreaterThan(lifelineX(3));
});
