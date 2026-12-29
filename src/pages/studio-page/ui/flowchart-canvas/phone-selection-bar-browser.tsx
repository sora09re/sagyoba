import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { FlowchartDiagram, SelectedElement } from "../../../../entities/flowchart";
import { useDiagramEditor } from "../../model/flowchart-editor/use-diagram-editor";
import { CommentOnElementContext } from "../comments/start-comment-context";
import { HistoryControlsContext } from "../pane-chrome/history-controls-context";
import { FlowchartCanvas } from "./flowchart-canvas";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import "@mantine/core/styles.css";
import "../studio-page.css";

const onConnect = vi.fn<(fromId: string, toId: string) => void>();
const onCreateNode = vi.fn<() => void>();
const onUndo = vi.fn<() => void>();
const commentOn = vi.fn<(id: string) => void>();
let savedDiagram = sampleFlowchart;
let cleanup = () => {};

beforeEach(async () => {
  savedDiagram = sampleFlowchart;
  await page.viewport(390, 760);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  commentOn.mockClear();
  onConnect.mockClear();
  onCreateNode.mockClear();
  onUndo.mockClear();
});

it("deletes the pressed node from the bar, and brings it back", async () => {
  await renderPhone(true);
  await userEvent.click(findElement('.react-flow__node[data-id="node_2"]'));
  await page.getByRole("button", { name: "削除", exact: true }).click();
  await expect.poll(() => savedDiagram.nodes.length).toBe(3);
  expect(savedDiagram.edges).toHaveLength(0);
  await expect.element(page.getByText("「条件を満たすか」を削除しました")).toBeVisible();
  await page.getByRole("status").getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(() => savedDiagram.nodes.length).toBe(4);
  expect(savedDiagram.edges).toHaveLength(3);
  await expect.element(page.getByText("「条件を満たすか」を削除しました")).not.toBeInTheDocument();
});

it("stops offering to undo the deletion after another edit", async () => {
  await renderPhone(true);
  await userEvent.click(findElement('.react-flow__node[data-id="node_4"]'));
  await page.getByRole("button", { name: "削除", exact: true }).click();
  await expect.element(page.getByText("「見送り」を削除しました")).toBeVisible();
  await rename("別の名前");
  await expect.poll(() => savedDiagram.nodes[0].label).toBe("別の名前");
  await expect.element(page.getByText("「見送り」を削除しました")).not.toBeInTheDocument();
});

it("copies, pastes and comments from the bar", async () => {
  await renderPhone(true);
  await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
  await page.getByRole("button", { name: "コメント", exact: true }).click();
  expect(commentOn).toHaveBeenCalledWith("node_1");
  await page.getByRole("button", { name: "コピー", exact: true }).click();
  await page.getByRole("button", { name: "貼り付け", exact: true }).click();
  await expect.poll(() => savedDiagram.nodes.length).toBe(5);
});

it("groups the pressed node from the rest of the actions", async () => {
  await renderPhone(true);
  await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
  await page.getByRole("button", { name: "ほかの操作" }).click();
  await page.getByRole("menuitem", { name: "グループにする" }).click();
  await expect.poll(() => savedDiagram.groups?.length).toBe(1);
});

it("renames and deletes the pressed line from the bar", async () => {
  await renderPhone(true);
  await userEvent.click(findElement('[data-edge-label="edge_2"] .flow-edge-label'));
  await page.getByRole("button", { name: "名前", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "接続ラベル" })).toHaveFocus();
  await page.getByRole("button", { name: "削除", exact: true }).click();
  await expect.poll(() => savedDiagram.edges.map(({ id }) => id)).toEqual(["edge_1", "edge_3"]);
});

it("connects the pressed node to the node pressed next", async () => {
  await renderPhone(true);
  await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
  await page.getByRole("button", { name: "つなぐ", exact: true }).click();
  await expect.element(page.getByText("接続先のノードを選んでください")).toBeVisible();
  await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
  expect(onConnect).not.toHaveBeenCalled();
  await userEvent.click(findElement('.react-flow__node[data-id="node_4"]'));
  expect(onConnect).toHaveBeenCalledExactlyOnceWith("node_1", "node_4");
  await expect.element(page.getByRole("toolbar", { name: "線をつなぐ" })).not.toBeInTheDocument();
});

it("stops connecting with the cancel button or the empty canvas", async () => {
  await renderPhone(true);
  const stops = [
    () => page.getByRole("button", { name: "やめる", exact: true }).click(),
    () => userEvent.click(findElement(".react-flow__pane"), { position: { x: 5, y: 5 } }),
  ];
  for (const stop of stops) {
    // oxlint-disable-next-line no-await-in-loop
    await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
    // oxlint-disable-next-line no-await-in-loop
    await page.getByRole("button", { name: "つなぐ", exact: true }).click();
    // oxlint-disable-next-line no-await-in-loop
    await stop();
    // oxlint-disable-next-line no-await-in-loop
    await userEvent.click(findElement('.react-flow__node[data-id="node_4"]'));
  }
  expect(onConnect).not.toHaveBeenCalled();
});

it("shows four large buttons while nothing is pressed, and keeps the rest in a menu", async () => {
  await renderPhone(true);
  const bar = page.getByRole("toolbar", { name: "フローチャート操作" });
  const buttons = [...bar.element().querySelectorAll("button")];
  expect(buttons.map((button) => button.textContent)).toEqual([
    "追加",
    "元に戻す",
    "やり直す",
    "ほかの操作",
  ]);
  for (const button of buttons) expect(button.offsetHeight).toBeGreaterThanOrEqual(44);
  await bar.getByRole("button", { name: "追加" }).click();
  expect(onCreateNode).toHaveBeenCalledOnce();
  await bar.getByRole("button", { name: "元に戻す" }).click();
  expect(onUndo).toHaveBeenCalledOnce();
  await bar.getByRole("button", { name: "ほかの操作" }).click();
  await expect.element(page.getByRole("menuitem", { name: "自動整列" })).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "図を PNG で保存" })).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "図を PNG でコピー" })).toBeVisible();
});

it("keeps the usual toolbar on a computer", async () => {
  await renderPhone(false);
  await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
  await expect.element(page.getByRole("toolbar", { name: "フローチャート操作" })).toBeVisible();
  await expect
    .element(page.getByRole("toolbar", { name: "選んだものの操作" }))
    .not.toBeInTheDocument();
});

async function rename(label: string) {
  await userEvent.click(findElement('.react-flow__node[data-id="node_1"]'));
  await page.getByRole("button", { name: "名前", exact: true }).click();
  await page.getByRole("textbox", { name: "ノードのタイトル" }).fill(label);
  await userEvent.keyboard("{Enter}");
}

/** テストのブラウザはマウスを使うので、指で使う画面かどうかだけを差し替える。 */
async function renderPhone(isTouch: boolean) {
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    matchMedia(query.replace("(pointer: coarse)", isTouch ? "(min-width: 0px)" : "(width: 0px)")),
  );
  const container = document.createElement("div");
  container.style.cssText = "height:700px;width:380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  root.render(
    <MantineProvider>
      <PhoneHarness />
    </MantineProvider>,
  );
  await expect.poll(() => container.querySelectorAll(".react-flow__edge").length).toBe(3);
}

export function PhoneHarness() {
  const [diagram, setDiagram] = useState(sampleFlowchart);
  const [selection, setSelection] = useState<SelectedElement>();
  const [selectedGroupId, setSelectedGroupId] = useState<string>();
  const clearSelection = () => {
    setSelection(undefined);
  };
  const editor = useDiagramEditor(diagram, (next: FlowchartDiagram) => {
    savedDiagram = { ...next, updatedAt: String(Number(diagram.updatedAt) + 1 || Date.now()) };
    setDiagram(savedDiagram);
    return Promise.resolve(savedDiagram);
  });
  const history = {
    canRedo: true,
    canUndo: true,
    onRedo: () => void editor.redo(),
    onUndo: () => {
      onUndo();
      void editor.undo();
    },
  };
  return (
    <HistoryControlsContext value={history}>
      <CommentOnElementContext value={commentOn}>
        <FlowchartCanvas
          diagram={diagram}
          groupActions={{
            onChangeGroupLabel: () => {},
            onGroupNodes: editor.groupNodes,
            onMoveNodesToGroup: () => {},
            onRemoveNodesFromGroup: () => {},
            onSelectGroup: setSelectedGroupId,
          }}
          selectedElement={selection}
          selectedGroupId={selectedGroupId}
          onBeginNodeMove={editor.beginNodeMove}
          onChangeEdgeLabel={() => {}}
          onChangeNodeLabel={(id, label) => void editor.updateNodeLabel(id, label)}
          onClearSelection={clearSelection}
          onCommitNodePositions={() => {}}
          onConnectElements={(from, to) => {
            onConnect(from.id, to.id);
          }}
          onCreateNode={onCreateNode}
          onPasteNodes={editor.pasteNodes}
          onRemoveEdge={() => {}}
          onRemoveElements={(input) => {
            void editor.removeElements(input);
            clearSelection();
          }}
          onSelectElement={setSelection}
        />
      </CommentOnElementContext>
    </HistoryControlsContext>
  );
}

function findElement(selector: string): Element {
  const element = document.querySelector(selector);
  if (element === null) throw new TypeError(`Missing ${selector}`);
  return element;
}
