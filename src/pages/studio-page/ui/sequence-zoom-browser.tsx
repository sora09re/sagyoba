import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/flowchart";
import { captureDownloads, toFirstDownload } from "./diagram-canvas/image-download-capture";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** 大きなシーケンス図の拡大・縮小・全体表示と、縮めたままの編集を確かめる。 */

const repository = createIndexedDbFileRepository();
const ids = ["A", "B", "C", "D", "E", "F"];
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 800);
  await clearDiagrams();
  const container = document.createElement("div");
  container.style.cssText = "height:780px;width:1380px;display:grid";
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
  await importLargeDiagram();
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

async function importLargeDiagram() {
  const messages = Array.from({ length: 12 }, (_, index) => `A->>B: 連絡${String(index)}`);
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Mermaid コード", exact: true })
    .fill(["sequenceDiagram", ...ids.map((id) => `participant ${id}`), ...messages].join("\n"));
  await page.getByRole("dialog").getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(12);
}

function find(selector: string): Element {
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`${selector} was not found.`);
  return element;
}

const boxOf = (selector: string) => find(selector).getBoundingClientRect();
const readPercent = () => Number(find(".sequence-zoom-percent").textContent.replace("%", ""));
const press = (name: string) => page.getByRole("button", { exact: true, name }).click();

async function readPairs(): Promise<readonly string[]> {
  const [summary] = await repository.list();
  const diagram = await repository.get(summary.id);
  if (diagram?.type !== "sequence") throw new Error("The sequence diagram was not saved.");
  return diagram.messages.map(
    ({ fromParticipantId, toParticipantId }) => `${fromParticipantId}>${toParticipantId}`,
  );
}

it("opens at a readable size, and shows the whole diagram with one button", async () => {
  expect(readPercent()).toBeGreaterThanOrEqual(70);
  expect(readPercent()).toBeLessThan(100);
  await press("全体を表示");
  await expect.poll(readPercent).toBeLessThan(70);
  const stage = boxOf(".sequence-diagram-stage");
  const last = boxOf('.sequence-participant-node-bottom[data-participant-id="F"]');
  expect(last.right).toBeLessThanOrEqual(stage.right);
  expect(last.bottom).toBeLessThanOrEqual(stage.bottom);
  await page.getByRole("button", { name: /^原寸に戻す/u }).click();
  await expect.poll(readPercent).toBe(100);
});

it("keeps the place under the pointer while zooming with the wheel", () => {
  const before = boxOf("[data-message-id] .sequence-message-label");
  const point = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
  const wheel = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    clientX: point.x,
    clientY: point.y,
    ctrlKey: true,
    deltaY: -25,
  });
  const percent = readPercent();
  find(".sequence-diagram-svg").dispatchEvent(wheel);
  expect(wheel.defaultPrevented).toBe(true);
  expect(readPercent()).toBeGreaterThan(percent);
  const after = boxOf("[data-message-id] .sequence-message-label");
  expect(Math.abs(after.x + after.width / 2 - point.x)).toBeLessThan(3);
  expect(Math.abs(after.y + after.height / 2 - point.y)).toBeLessThan(3);
});

it("edits a small diagram with controls of the usual size", async () => {
  await press("全体を表示");
  await expect.poll(readPercent).toBeLessThan(70);
  await userEvent.click(page.elementLocator(find(".sequence-message-label")));
  await expect.element(page.getByRole("toolbar", { name: "メッセージの操作" })).toBeVisible();
  const label = boxOf(".sequence-message-label");
  const toolbar = boxOf(".sequence-selection-toolbar");
  expect(boxOf(".sequence-inline-icon-button").height).toBeCloseTo(22, 0);
  expect(Math.abs(toolbar.x + toolbar.width / 2 - label.x - label.width / 2)).toBeLessThan(3);
  expect(toolbar.top - label.bottom).toBeGreaterThan(0);
  expect(toolbar.top - label.bottom).toBeLessThan(30);

  await userEvent.dragAndDrop(
    page.elementLocator(find('.sequence-lifeline-hit[data-participant-id="C"]')),
    page.elementLocator(find('.sequence-lifeline-hit[data-participant-id="E"]')),
  );
  const editor = page.getByRole("textbox", { name: "メッセージをその場で編集" });
  await expect.element(editor).toHaveFocus();
  expect(editor.element().getBoundingClientRect().height).toBeCloseTo(26, 0);
  await userEvent.keyboard("{Enter}");
  const pairs = await readPairs();
  expect(pairs).toContain("C>E");
});

it("saves the image at the original size even while the diagram is small", async () => {
  const saved = captureDownloads();
  const readImageSize = async () => {
    saved.length = 0;
    await press("図を PNG で保存");
    await expect.poll(() => saved.length, { timeout: 10_000 }).toBe(1);
    const { height, width } = await createImageBitmap(toFirstDownload(saved).blob);
    return { height, width };
  };
  await page.getByRole("button", { name: /^原寸に戻す/u }).click();
  const original = await readImageSize();
  await press("全体を表示");
  await expect.poll(readPercent).toBeLessThan(70);
  const small = await readImageSize();
  expect(Math.abs(small.width - original.width)).toBeLessThanOrEqual(4);
  expect(Math.abs(small.height - original.height)).toBeLessThanOrEqual(4);
  expect(readPercent()).toBeLessThan(70);
});
