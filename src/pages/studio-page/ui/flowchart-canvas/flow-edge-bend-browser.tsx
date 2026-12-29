import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  bendEdge,
  importFlowchartMermaid,
  type FlowchartDiagram,
  type FlowchartEdgeBend,
  type SelectedElement,
} from "@/entities/flowchart";
import { noopGroupActions } from "./flow-canvas-test-actions";
import { FlowchartCanvas } from "./flowchart-canvas";
import "@mantine/core/styles.css";
import "../studio-page.css";

const code = `flowchart LR
  a -->|名前| b
  a --> a
  %% layout a 0 0
  %% layout b 500 200
`;
const edgePath = '.react-flow__edge[data-id="import_edge_0"] .react-flow__edge-path';
const noElement: SelectedElement | undefined = undefined;

describe("bending an edge on the canvas", () => {
  it("bends the selected edge with the handle, and resets it with a double click", async () => {
    const { bends, container, root } = await renderCanvas();
    try {
      await expect.poll(() => container.querySelector(edgePath)?.getAttribute("d")).toBeTruthy();
      const automatic = readPath(container);
      expect(findHandle(container)).toBeNull();

      // 線は斜めなので、囲む四角の真ん中を押しても線に当たるとは限らない。
      findEdge(container).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await expect.poll(() => findHandle(container)).not.toBeNull();
      const before = readCenter(findHandle(container));
      await dragHandle(container, 40, -120);

      await expect.poll(() => bends.length).toBe(1);
      const after = readCenter(findHandle(container));
      expect(after.x - before.x).toBeCloseTo(40, -0.7);
      expect(after.y - before.y).toBeCloseTo(-120, -0.7);
      expect(readPath(container)).not.toBe(automatic);

      await userEvent.dblClick(page.getByRole("button", { name: "矢印を曲げる" }));
      await expect.poll(() => bends).toEqual([expect.anything(), undefined]);
      await expect.poll(() => readPath(container)).toBe(automatic);
    } finally {
      root.unmount();
      container.remove();
    }
  });
});

async function dragHandle(container: HTMLElement, x: number, y: number) {
  const handle = findHandle(container);
  if (handle === null) throw new Error("Missing handle");
  const start = readCenter(handle);
  const pointer = (type: string, clientX: number, clientY: number) =>
    handle.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        clientX,
        clientY,
        isPrimary: true,
        pointerId: 1,
      }),
    );
  // 合成したポインターは、本物の指やマウスではないのでつかめない。
  handle.setPointerCapture = () => {};
  pointer("pointerdown", start.x, start.y);
  pointer("pointermove", start.x + x / 2, start.y + y / 2);
  await expect.poll(() => readCenter(findHandle(container)).y).toBeLessThan(start.y - 20);
  pointer("pointermove", start.x + x, start.y + y);
  await expect.poll(() => readCenter(findHandle(container)).y).toBeLessThan(start.y - 100);
  pointer("pointerup", start.x + x, start.y + y);
}

async function renderCanvas() {
  const diagram = await importFlowchartMermaid(code);
  const bends: (FlowchartEdgeBend | undefined)[] = [];
  const container = document.createElement("div");
  container.style.cssText = "height:700px;width:1000px;position:relative;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <BendHarness initialDiagram={diagram} onBend={(bend) => void bends.push(bend)} />
    </MantineProvider>,
  );
  return { bends, container, root };
}

export function BendHarness({
  initialDiagram,
  onBend,
}: {
  readonly initialDiagram: FlowchartDiagram;
  readonly onBend: (bend: FlowchartEdgeBend | undefined) => void;
}) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [selectedElement, setSelectedElement] = useState(noElement);

  return (
    <FlowchartCanvas
      diagram={diagram}
      groupActions={noopGroupActions}
      selectedElement={selectedElement}
      selectedGroupId={undefined}
      onBeginNodeMove={() => {}}
      onChangeEdgeBend={(edgeId, bend) => {
        onBend(bend);
        setDiagram((current) => bendEdge(current, { bend, edgeId }));
      }}
      onChangeEdgeLabel={() => {}}
      onChangeNodeLabel={() => {}}
      onClearSelection={() => {
        setSelectedElement(noElement);
      }}
      onCommitNodePositions={() => {}}
      onConnectElements={() => {}}
      onCreateNode={() => {}}
      onRemoveEdge={() => {}}
      onRemoveElements={() => {}}
      onSelectElement={setSelectedElement}
    />
  );
}

function findHandle(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(".flow-edge-bend-handle");
}

function findEdge(container: HTMLElement): Element {
  const path = container.querySelector('.react-flow__edge[data-id="import_edge_0"]');
  if (path === null) throw new Error("Missing edge");
  return path;
}

function readPath(container: HTMLElement): string {
  return container.querySelector(edgePath)?.getAttribute("d") ?? "";
}

function readCenter(element: Element | null) {
  const rect = element?.getBoundingClientRect() ?? new DOMRect();
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}
