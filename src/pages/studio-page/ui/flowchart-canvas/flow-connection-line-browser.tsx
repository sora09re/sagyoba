import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { addEdge, importFlowchartMermaid, type FlowchartDiagram } from "@/entities/flowchart";
import { noopGroupActions } from "./flow-canvas-test-actions";
import { FlowchartCanvas } from "./flowchart-canvas";
import "@mantine/core/styles.css";
import "../studio-page.css";

const source = `flowchart TB
  start@{ shape: rect, label: "Start" }
  finish@{ shape: rect, label: "Finish" }
  subgraph team["Team"]
    member@{ shape: rect, label: "Member" }
  end
  %% layout start 100 100
  %% layout finish 420 330
  %% layout member 700 100`;

const connectionPath = ".react-flow__connection-path";
const edgePath = ".react-flow__edge-path";

const center = { x: 0.5, y: 0.5 };

it.each([
  {
    at: center,
    place: "a handle",
    selector: '[data-id="finish"] .react-flow__handle-left',
    target: "finish",
  },
  {
    at: center,
    place: "the middle of a node",
    selector: '[data-id="finish"] .flow-node',
    target: "finish",
  },
  {
    // 中の箱も、枠のつなぐ点もない、左下の隅。
    at: { x: 0.05, y: 0.95 },
    place: "an empty place in a group",
    selector: "[data-group-id]",
    target: "group_anchor_team",
  },
])("draws the line while connecting to $place, and keeps it", async ({ at, selector, target }) => {
  const { container, unmount } = await renderCanvas();

  try {
    const to = findPart(container, selector);
    startConnection(container);
    fireMouse(document, "mousemove", to, { at });
    await expect.poll(() => readPath(container, connectionPath)).toMatch(/^M /u);
    const drawing = readPath(container, connectionPath);
    const marker = container.querySelector(connectionPath)?.getAttribute("marker-end");
    fireMouse(document, "mouseup", to, { at });

    // 離す前に見えていた線が、そのままつないだ線になる。
    await expect.poll(() => readPath(container, edgePath)).toBe(drawing);
    expect(container.querySelectorAll(edgePath)).toHaveLength(1);
    expect(container.querySelector(".react-flow__edge")?.getAttribute("aria-label")).toBe(
      `Edge from start to ${target}`,
    );
    expect(marker).toMatch(/^url\(#/u);
  } finally {
    unmount();
  }
});

it("does not connect when dropped on an empty place or on the same node", async () => {
  const { container, unmount } = await renderCanvas();

  try {
    const start = findPart(container, '[data-id="start"] .flow-node');
    startConnection(container);
    await expect.poll(() => container.querySelector(connectionPath)).not.toBeNull();
    fireMouse(document, "mouseup", start, { shift: 200 });
    startConnection(container);
    fireMouse(document, "mousemove", start);
    fireMouse(document, "mouseup", start);
    await expect.poll(() => container.querySelector(connectionPath)).toBeNull();

    expect(container.querySelectorAll(edgePath)).toHaveLength(0);
  } finally {
    unmount();
  }
});

async function renderCanvas() {
  const diagram = await importFlowchartMermaid(source);
  const container = document.createElement("div");
  container.style.cssText = "height:700px;width:1000px;position:relative;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <ConnectableCanvas initialDiagram={diagram} />
    </MantineProvider>,
  );
  await expect.poll(() => container.querySelectorAll(".react-flow__handle")).toHaveLength(10);

  return {
    container,
    unmount: () => {
      root.unmount();
      container.remove();
    },
  };
}

/** 「Start」の右の点から、線を引き始める。 */
function startConnection(container: HTMLElement) {
  const handle = findPart(container, '[data-id="start"] .react-flow__handle-right');
  fireMouse(handle, "mousedown", handle);
  fireMouse(document, "mousemove", handle, { shift: 40 });
}

export function ConnectableCanvas({
  initialDiagram,
}: {
  readonly initialDiagram: FlowchartDiagram;
}) {
  const [diagram, setDiagram] = useState(initialDiagram);

  return (
    <FlowchartCanvas
      diagram={diagram}
      groupActions={noopGroupActions}
      selectedElement={undefined}
      selectedGroupId={undefined}
      onBeginNodeMove={() => {}}
      onChangeEdgeLabel={() => {}}
      onChangeNodeLabel={() => {}}
      onClearSelection={() => {}}
      onCommitNodePositions={() => {}}
      onConnectElements={(from, to) => {
        setDiagram((current) => addEdge(current, { from, to }));
      }}
      onCreateNode={() => {}}
      onRemoveEdge={() => {}}
      onRemoveElements={() => {}}
      onSelectElement={() => {}}
    />
  );
}

function findPart(container: HTMLElement, selector: string): Element {
  const part = container.querySelector(selector);

  if (part === null) {
    throw new Error(`Missing ${selector}`);
  }

  return part;
}

/** 要素の中の、割合で決めた所（初めは真ん中）に、マウスの操作を送る。 */
function fireMouse(
  receiver: EventTarget,
  type: string,
  element: Element,
  { at = center, shift = 0 } = {},
) {
  const { height, width, x, y } = element.getBoundingClientRect();
  receiver.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      button: 0,
      clientX: x + width * at.x + shift,
      clientY: y + height * at.y,
      view: globalThis.window,
    }),
  );
}

function readPath(container: HTMLElement, selector: string): string | null | undefined {
  return container.querySelector(selector)?.getAttribute("d");
}
