import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { FlowchartDiagram, SelectedElement } from "../../../../entities/flowchart";
import { useDiagramEditor } from "../../model/flowchart-editor/use-diagram-editor";
import { FlowchartCanvas } from "./flowchart-canvas";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import "@mantine/core/styles.css";
import "../studio-page.css";

let savedDiagram = sampleFlowchart;

beforeEach(async () => {
  await page.viewport(1200, 900);
});

it.each(["Control", "Meta"])(
  "copies with %s and supports repeat paste, undo and redo",
  async (modifier) => {
    const { root, container } = renderCanvas();
    try {
      await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
      await userEvent.click(findNode("node_2"));
      await userEvent.keyboard("{Shift>}");
      await userEvent.click(findNode("node_3"));
      await userEvent.keyboard("{/Shift}");
      await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
      await userEvent.keyboard(`{${modifier}>}c{/${modifier}}`);
      await expect
        .element(page.getByText("2 個のノードをコピーしました", { exact: true }))
        .toBeVisible();
      await userEvent.keyboard(`{${modifier}>}v{/${modifier}}`);
      await expect.poll(() => savedDiagram.nodes.length).toBe(6);
      expect(savedDiagram.edges).toHaveLength(4);
      expect(savedDiagram.edges[3].label).toBe("Yes");
      await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
      await page.getByRole("button", { name: "ノードを貼り付け", exact: true }).click();
      await expect.poll(() => savedDiagram.nodes.length).toBe(8);
      expect(savedDiagram.nodes[6].position).toEqual({ x: 184, y: 264 });
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await expect.poll(() => savedDiagram.nodes.length).toBe(6);
      expect(savedDiagram.edges).toHaveLength(4);
      await page.getByRole("button", { name: "Redo", exact: true }).click();
      await expect.poll(() => savedDiagram.nodes.length).toBe(8);
      expect(savedDiagram.edges).toHaveLength(5);
    } finally {
      root.unmount();
      container.remove();
    }
  },
);

it("keeps selection after saving and leaves text editing shortcuts alone", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await userEvent.click(findNode("node_1"));
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(findNode("node_2"));
    await userEvent.keyboard("{/Shift}");
    await page.getByRole("button", { name: "Save title", exact: true }).click();
    await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
    await page.getByRole("button", { name: "選択ノードをコピー", exact: true }).click();
    await userEvent.dblClick(findNode("node_1"));
    const input = container.querySelector(".flow-node textarea");
    expect(input).toBeInstanceOf(HTMLTextAreaElement);
    const keydown = new KeyboardEvent("keydown", {
      key: "v",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    input?.dispatchEvent(keydown);
    expect(keydown.defaultPrevented).toBe(false);
    expect(savedDiagram.nodes).toHaveLength(4);
  } finally {
    root.unmount();
    container.remove();
  }
});

it("copies nodes selected by a Shift-drag selection rectangle", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await selectRectangle(container);
    await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
    await moveSelection(container);
    await expect.poll(() => savedDiagram.nodes[0].position.x).toBeGreaterThan(120);
    expect(savedDiagram.nodes[1].position.x).toBe(savedDiagram.nodes[0].position.x);
    await page.getByRole("button", { name: "選択ノードをコピー", exact: true }).click();
    await page.getByRole("button", { name: "ノードを貼り付け", exact: true }).click();
    await expect.poll(() => savedDiagram.nodes.length).toBe(6);
    expect(savedDiagram.edges).toHaveLength(4);
  } finally {
    root.unmount();
    container.remove();
  }
});

it("deletes every node of a rectangle selection from the saved diagram, not only from the canvas", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await selectRectangle(container);
    await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
    await userEvent.keyboard("{Backspace}");
    await expect
      .poll(() => savedDiagram.nodes.map((node) => node.id))
      .toEqual(["node_3", "node_4"]);
    expect(savedDiagram.edges).toEqual([]);
    expect(container.querySelectorAll(".react-flow__node-flow-node")).toHaveLength(2);
    // 図が変わっても、消したノードは戻らない。
    await page.getByRole("button", { name: "Save title", exact: true }).click();
    await expect.poll(() => savedDiagram.title).toBe("Changed");
    expect(container.querySelectorAll(".react-flow__node-flow-node")).toHaveLength(2);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => savedDiagram.nodes).toEqual(sampleFlowchart.nodes);
    expect(container.querySelectorAll(".react-flow__node-flow-node")).toHaveLength(4);
  } finally {
    root.unmount();
    container.remove();
  }
});

it("deletes the selected nodes or line with the toolbar button", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    const deleteButton = page.getByRole("button", { name: "選んだものを削除", exact: true });
    await expect.element(deleteButton).toBeDisabled();

    await selectRectangle(container);
    await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
    await deleteButton.click();
    await expect
      .poll(() => savedDiagram.nodes.map((node) => node.id))
      .toEqual(["node_3", "node_4"]);
    await expect.element(deleteButton).toBeDisabled();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => savedDiagram.nodes).toEqual(sampleFlowchart.nodes);

    const [edge] = sampleFlowchart.edges;
    container
      .querySelector(`.react-flow__edge[data-id="${edge.id}"]`)
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await deleteButton.click();
    await expect.poll(() => savedDiagram.edges.some(({ id }) => id === edge.id)).toBe(false);
    expect(savedDiagram.nodes).toEqual(sampleFlowchart.nodes);
  } finally {
    root.unmount();
    container.remove();
  }
});

it("clears a rectangle selection of nodes when a group is selected", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await userEvent.click(findNode("node_3"));
    await page.getByRole("button", { name: "グループにする", exact: true }).click();
    await userEvent.keyboard("{Escape}");
    await selectRectangle(container);
    await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(2);
    await page.getByRole("button", { name: "グループ「新しいグループ」", exact: true }).click();
    await expect.poll(() => container.querySelectorAll(".flow-node-selected").length).toBe(0);
  } finally {
    root.unmount();
    container.remove();
  }
});

async function selectRectangle(container: HTMLElement) {
  const pane = container.querySelector(".react-flow__pane");
  if (!(pane instanceof HTMLElement)) throw new TypeError("Missing pane");
  const bounds = pane.getBoundingClientRect();
  const first = findNode("node_1").getBoundingClientRect();
  const second = findNode("node_2").getBoundingClientRect();
  await userEvent.keyboard("{Shift>}");
  await userEvent.dragAndDrop(pane, pane, {
    sourcePosition: {
      x: Math.min(first.left, second.left) - bounds.left - 10,
      y: first.top - bounds.top - 10,
    },
    targetPosition: {
      x: Math.max(first.right, second.right) - bounds.left + 10,
      y: second.bottom - bounds.top + 10,
    },
  });
  await userEvent.keyboard("{/Shift}");
}

it("automatically arranges an existing diagram and restores its original positions with Undo", async () => {
  const { root, container } = renderCanvas();
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(4);
    await page.getByRole("button", { name: "自動整列", exact: true }).click();
    await expect
      .poll(() => savedDiagram.nodes[0].position)
      .not.toEqual(sampleFlowchart.nodes[0].position);
    expect(savedDiagram.edges).toEqual(sampleFlowchart.edges);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => savedDiagram.nodes).toEqual(sampleFlowchart.nodes);
  } finally {
    root.unmount();
    container.remove();
  }
});

function renderCanvas() {
  savedDiagram = sampleFlowchart;
  const container = document.createElement("div");
  container.style.cssText =
    "height:720px;width:1100px;position:relative;display:flex;flex-direction:column";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <ClipboardHarness />
    </MantineProvider>,
  );
  return { root, container };
}

export function ClipboardHarness() {
  const [diagram, setDiagram] = useState(sampleFlowchart);
  const [selection, setSelection] = useState<SelectedElement | undefined>();
  const [selectedGroupId, setSelectedGroupId] = useState<string>();
  const editor = useDiagramEditor(diagram, (next: FlowchartDiagram) => {
    savedDiagram = { ...next, updatedAt: String(Number(diagram.updatedAt) + 1 || Date.now()) };
    setDiagram(savedDiagram);
    return Promise.resolve(savedDiagram);
  });
  return (
    <>
      <button onClick={() => void editor.undo()}>Undo</button>
      <button onClick={() => void editor.redo()}>Redo</button>
      <button
        onClick={() =>
          void editor.applyFlowchartUpdate((current) => ({ ...current, title: "Changed" }))
        }
      >
        Save title
      </button>
      <div style={{ display: "grid", flex: 1, minHeight: 0 }}>
        <FlowchartCanvas
          diagram={diagram}
          groupActions={{
            onChangeGroupLabel: (groupId, label) => void editor.updateGroupLabel(groupId, label),
            onGroupNodes: editor.groupNodes,
            onMoveNodesToGroup: (nodeIds, groupId) =>
              void editor.moveNodesToGroup(nodeIds, groupId),
            onRemoveNodesFromGroup: (nodeIds) => void editor.removeNodesFromGroup(nodeIds),
            onSelectGroup: setSelectedGroupId,
          }}
          selectedElement={selection}
          selectedGroupId={selectedGroupId}
          onBeginNodeMove={editor.beginNodeMove}
          onCommitNodePositions={(updates) => void editor.commitNodePositions(updates)}
          onChangeEdgeLabel={() => {}}
          onChangeNodeLabel={(id, label) => void editor.updateNodeLabel(id, label)}
          onClearSelection={() => {
            setSelection(undefined);
          }}
          onConnectElements={() => {}}
          onCreateNode={() => {}}
          onRemoveEdge={() => {}}
          onRemoveElements={(input) => void editor.removeElements(input)}
          onSelectElement={setSelection}
          onAutoLayout={editor.autoLayout}
          onPasteNodes={editor.pasteNodes}
        />
      </div>
    </>
  );
}

function findNode(id: string): HTMLElement {
  const node = document.querySelector(`.react-flow__node[data-id="${id}"]`);
  if (!(node instanceof HTMLElement)) throw new TypeError(`Missing node ${id}`);
  return node;
}

async function moveSelection(container: HTMLElement) {
  const rectangle = container.querySelector(".react-flow__nodesselection-rect");
  if (!(rectangle instanceof HTMLElement)) throw new TypeError("Missing selection rectangle");
  await userEvent.dragAndDrop(rectangle, rectangle, {
    steps: 10,
    sourcePosition: { x: 5, y: 5 },
    targetPosition: { x: 45, y: 45 },
  });
}
