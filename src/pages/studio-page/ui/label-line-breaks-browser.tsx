import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  createIndexedDbFileRepository,
  generateDiagramMermaid,
  importDiagramMermaid,
} from "../../../entities/flowchart";
import { StudioPage } from "./studio-page";
import { type EditorCase, editorCases, inspectorCases } from "./label-line-breaks-cases";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** 図の名前の欄で、Shift+Enter が改行、Enter が決定になることを、どの図でも同じ手順で確かめる。 */

const repository = createIndexedDbFileRepository();
const canvasBackground = ".react-flow__pane, .sequence-canvas-background";
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

describe("図の上の名前の欄", () => {
  it.each(editorCases)(
    "$name: Shift+Enter で改行し、Enter で決めると、図の上も2行になる",
    async (editorCase) => {
      const { label } = editorCase;
      await renderDiagram(editorCase.source);
      const field = await openEditor(editorCase);
      const oneLineHeight = heightOf(field);

      await userEvent.keyboard("一行目{Shift>}{Enter}{/Shift}二行目");
      await expect.element(field).toHaveValue("一行目\n二行目");
      expect(heightOf(field)).toBeGreaterThan(oneLineHeight + 10);

      await userEvent.keyboard("{Enter}");
      await expect.poll(readSavedMermaid).toContain("一行目<br/>二行目");
      await clearSelection();
      await expect.poll(() => lineTops(label)).toHaveLength(2);
    },
  );

  it.each(editorCases)(
    "$name: 行を増やしても、書いている文字がほかの箱やボタンに隠れない",
    async (editorCase) => {
      await renderDiagram(editorCase.source);
      const field = await openEditor(editorCase);

      await userEvent.keyboard("{Shift>}{Enter}{Enter}{Enter}{Enter}{/Shift}");
      await expect.element(field).toHaveValue("\n\n\n\n");
      expect(countHiddenPoints(field.element())).toBe(0);
    },
  );

  it.each(editorCases.filter(({ open }) => open === "double-click"))(
    "$name: 改行したあとの Escape で、元の名前に戻す",
    async (editorCase) => {
      await renderDiagram(editorCase.source);
      const before = await readSavedMermaid();
      const field = await openEditor(editorCase);

      await userEvent.keyboard("一行目{Shift>}{Enter}{/Shift}二行目{Escape}");
      await expect.element(field).not.toBeInTheDocument();
      expect(lineTops(editorCase.label)).toHaveLength(1);
      expect(await readSavedMermaid()).toBe(before);
    },
  );
});

describe("選んだものの編集の欄", () => {
  it.each(inspectorCases)(
    "$name: Shift+Enter で改行し、Enter で決めると、図の上も2行になる",
    async ({ label, source, textbox }) => {
      await renderDiagram(source);
      await waitForLabel(label);
      await userEvent.click(findElement(label));
      await page.getByRole("button", { name: "選んだものを編集する" }).click();
      const field = page
        .getByRole("region", { name: "選んだものの編集" })
        .getByRole("textbox", { name: textbox, exact: true });
      await userEvent.tripleClick(field);
      const oneLineHeight = heightOf(field);

      await userEvent.keyboard("一行目{Shift>}{Enter}{/Shift}二行目");
      await expect.element(field).toHaveValue("一行目\n二行目");
      expect(heightOf(field)).toBeGreaterThan(oneLineHeight + 10);

      await userEvent.keyboard("{Enter}");
      await expect.element(field).not.toHaveFocus();
      await expect.poll(readSavedMermaid).toContain("一行目<br/>二行目");
      await clearSelection();
      await expect.poll(() => lineTops(label)).toHaveLength(2);
    },
  );
});

async function renderDiagram(source: string): Promise<void> {
  await repository.save(await importDiagramMermaid(source));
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
}

async function openEditor({ label, open, position, textbox }: EditorCase) {
  await waitForLabel(label);
  const field = page.getByRole("textbox", { name: textbox, exact: true });

  if (open === "double-click") {
    await userEvent.dblClick(findElement(label), position === undefined ? {} : { position });
  } else {
    await userEvent.click(findElement(label));
    await userEvent.tripleClick(field);
  }

  await expect.element(field).toHaveFocus();
  return field;
}

/** 線の欄は、選んでいるあいだ出たままなので、図の余白を押して、選ぶのをやめる。 */
async function clearSelection(): Promise<void> {
  await userEvent.click(findElement(canvasBackground), { position: { x: 20, y: 200 } });
}

async function waitForLabel(label: string): Promise<void> {
  await expect.poll(() => document.querySelector(label)).not.toBeNull();
}

function findElement(selector: string) {
  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`${selector} was not found.`);
  }

  return page.elementLocator(element);
}

function heightOf(field: ReturnType<typeof page.getByRole>): number {
  return field.element().getBoundingClientRect().height;
}

/** 欄の中の、ほかのものが上に重なって見えない点の数。 */
function countHiddenPoints(field: Element): number {
  const { height, left, top, width } = field.getBoundingClientRect();
  const ratios = [0.1, 0.3, 0.5, 0.7, 0.9];

  return ratios
    .flatMap((x) => ratios.map((y) => ({ x: left + width * x, y: top + height * y })))
    .filter(({ x, y }) => document.elementFromPoint(x, y) !== field).length;
}

/** 文字が見えている行の、画面での上端。 */
function lineTops(selector: string): readonly number[] {
  const walker = document.createTreeWalker(findElement(selector).element(), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const tops = new Set<number>();

  while (walker.nextNode() !== null) {
    range.selectNodeContents(walker.currentNode);

    for (const rect of range.getClientRects()) {
      if (rect.width > 0) {
        tops.add(Math.round(rect.top));
      }
    }
  }

  return [...tops];
}

async function readSavedMermaid(): Promise<string> {
  const [summary] = await repository.list();
  const file = summary === undefined ? undefined : await repository.get(summary.id);

  if (file === undefined || !("type" in file)) {
    throw new Error("The diagram was not saved.");
  }

  return generateDiagramMermaid(file);
}
