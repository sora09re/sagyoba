import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/studio-file";
import { chooseFileAction } from "./file-list/file-menu-ui-driver";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  localStorage.clear();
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
});

afterEach(() => {
  cleanup();
});

async function createDiagram(type: string, title: string) {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: type, exact: true }).click();
  await page.getByRole("textbox", { name: "タイトル" }).fill(title);
  await page.getByRole("button", { name: "作成", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
}

const readSelection = () => document.getSelection()?.toString() ?? "";
const note = () => page.getByRole("textbox", { name: "Markdown" });

function noteLine(index: number): Element {
  const line = [...document.querySelectorAll(".cm-line")].at(index);
  if (line === undefined) throw new Error("no line");
  return line;
}

async function openNoteBesideFlowchart() {
  await createDiagram("フローチャート", "右の図");
  await page.getByRole("button", { name: "ノードを追加", exact: true }).click();
  await expect.poll(() => document.querySelectorAll(".react-flow__node-flow-node").length).toBe(1);
  await createDiagram("ノート（Markdown）", "左のノート");
  await chooseFileAction("右の図", "右に並べて開く");
  await note().click();
  await userEvent.keyboard("first line{Enter}second line{Enter}third line");
}

/** Shift を押しながら、右の図のノードを囲む。 */
async function shiftDragOverFlowchart() {
  const canvas = document.querySelector("[data-pane=side] .react-flow__pane");
  if (canvas === null) throw new Error("no canvas");
  const { height, width } = canvas.getBoundingClientRect();
  await userEvent.keyboard("{Shift>}");
  await userEvent.dragAndDrop(canvas, canvas, {
    sourcePosition: { x: 20, y: 60 },
    targetPosition: { x: width - 20, y: height - 260 },
  });
  await userEvent.keyboard("{/Shift}");
}

it("selects only the nodes when shift-dragging on the flowchart beside a note", async () => {
  await openNoteBesideFlowchart();
  // カーソルの後ろに文字があると、そこまで選択が広がる。
  await userEvent.keyboard("{ArrowUp}{ArrowUp}");

  await shiftDragOverFlowchart();

  await expect
    .poll(() => document.querySelectorAll("[data-pane=side] .react-flow__node.selected").length)
    .toBe(1);
  expect(readSelection()).toBe("");
  // フォーカスが左に戻ると、続けて押した Delete などがノートの文字を消してしまう。
  expect(note().element().contains(document.activeElement)).toBe(false);
});

it("drops the text already selected in the note when shift-dragging on the flowchart", async () => {
  await openNoteBesideFlowchart();
  await userEvent.keyboard("{Shift>}{Home}{/Shift}");
  expect(readSelection()).toBe("third line");

  await shiftDragOverFlowchart();

  expect(readSelection()).toBe("");
});

it("still extends the selection with shift-click inside the note", async () => {
  await openNoteBesideFlowchart();
  await userEvent.click(noteLine(-3), { position: { x: 1, y: 8 } });
  await userEvent.click(noteLine(-1), { modifiers: ["Shift"], position: { x: 1, y: 8 } });

  expect(readSelection()).toContain("second line");
});
