import { page, userEvent } from "vite-plus/test/browser/context";
import { MantineProvider } from "@mantine/core";
import { StrictMode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { describe, expect, it } from "vite-plus/test";
import type {
  FlowchartDiagram,
  FlowchartEdgeEndpoint,
  SelectedElement,
} from "../../../../entities/flowchart";
import { addEdge } from "../../../../entities/flowchart";
import { FlowchartCanvas } from "./flowchart-canvas";
import { noopGroupActions, toPathMidpointOnScreen } from "./flow-canvas-test-actions";
import "@mantine/core/styles.css";
import "../studio-page.css";

type ConnectionExpectation = {
  readonly from: FlowchartEdgeEndpoint;
  readonly sourceSelector: string;
  readonly targetSelector: string;
  readonly to: FlowchartEdgeEndpoint;
};

describe("FlowchartCanvas browser connections", () => {
  it.each(connectionExpectations)(
    "connects $sourceSelector to $targetSelector",
    async (expectation) => {
      const diagram = toBrowserTestDiagram();
      const root = createBrowserRoot();

      try {
        renderCanvas(root, diagram);
        const connection = await connectAndReadConnection(expectation);

        expect(connection.edgeCount).toBe(1);
        expect(connection.lastConnection).toEqual({
          from: expectation.from,
          to: expectation.to,
        });
      } finally {
        root.unmount();
      }
    },
  );

  it("selects and edits an edge between groups", async () => {
    // 線の上の点が画面の中に入るように広げる。
    await page.viewport(1440, 1000);
    const diagram = toBrowserTestDiagramWithGroupEdge();
    const root = createBrowserRoot();

    try {
      renderCanvas(root, diagram);
      const hitArea = await findElement(".react-flow__edge-interaction");

      // 線はノードをよけて曲がるので、箱の真ん中ではなく線の上の点が当たり判定になることを確かめて押す。
      const midpoint = toPathMidpointOnScreen(hitArea);
      expect(document.elementFromPoint(midpoint.x + 40, midpoint.y)).toBe(hitArea);
      hitArea.dispatchEvent(
        new MouseEvent("click", { bubbles: true, clientX: midpoint.x, clientY: midpoint.y }),
      );
      await expect
        .poll(readSelectedElement)
        .toEqual({ id: "edge_group_alpha_to_beta", type: "edge" });

      // ふつうの線と同じように、名前の入力と削除のボタンが線の上に出る。
      const controls = await findElement('[data-edge-label="edge_group_alpha_to_beta"] fieldset');
      expect(controls.querySelector("textarea")?.value).toBe("Group edge");
      expect(controls.querySelectorAll(".flow-edge-delete")).toHaveLength(1);
    } finally {
      root.unmount();
    }
  });
});

async function connectAndReadConnection(expectation: ConnectionExpectation): Promise<{
  readonly edgeCount: number;
  readonly lastConnection: LastConnection | undefined;
}> {
  const [source, target] = await Promise.all([
    findElement(expectation.sourceSelector),
    findElement(expectation.targetSelector),
  ]);

  await userEvent.dragAndDrop(source, target, { force: true });
  await expect.poll(() => lastEdgeCount).toBe(1);

  return {
    edgeCount: lastEdgeCount,
    lastConnection,
  };
}

function renderCanvas(root: Root, initialDiagram: FlowchartDiagram): void {
  root.render(
    <StrictMode>
      <MantineProvider>
        <BrowserCanvasHarness initialDiagram={initialDiagram} />
      </MantineProvider>
    </StrictMode>,
  );
}

export function BrowserCanvasHarness({
  initialDiagram,
}: {
  readonly initialDiagram: FlowchartDiagram;
}) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [selectedElement, setSelectedElement] = useState<SelectedElement | undefined>();

  return (
    <FlowchartCanvas
      diagram={diagram}
      groupActions={noopGroupActions}
      selectedElement={selectedElement}
      selectedGroupId={undefined}
      onBeginNodeMove={() => {}}
      onChangeEdgeLabel={() => {}}
      onChangeNodeLabel={() => {}}
      onClearSelection={() => {
        setSelectedElement(undefined);
        writeSelectedElement();
      }}
      onCommitNodePositions={() => {}}
      onConnectElements={(from, to) => {
        setDiagram((currentDiagram) => {
          const nextDiagram = addEdge(currentDiagram, { from, to });
          lastConnection = { from, to };
          lastEdgeCount = nextDiagram.edges.length;

          return nextDiagram;
        });
      }}
      onCreateNode={() => {}}
      onRemoveEdge={() => {}}
      onRemoveElements={() => {}}
      onSelectElement={(element) => {
        setSelectedElement(element);
        writeSelectedElement(element);
      }}
    />
  );
}

function createBrowserRoot(): Root {
  lastConnection = undefined;
  lastEdgeCount = 0;
  lastSelectedElement = undefined;
  document.body.innerHTML = "";
  const container = document.createElement("div");
  container.style.height = "720px";
  container.style.width = "960px";
  const style = document.createElement("style");
  style.textContent = `
    body {
      margin: 0;
    }

    .browser-canvas-root,
    .browser-canvas-root .canvas-panel {
      height: 100%;
    }
  `;
  container.className = "browser-canvas-root";
  document.head.append(style);
  document.body.append(container);

  return createRoot(container);
}

async function findElement(selector: string): Promise<Element> {
  await expect.poll(() => document.body.innerHTML.includes("browser-canvas-root")).toBe(true);

  try {
    await expect.poll(() => document.querySelector(selector) === null).toBe(false);
  } catch (error) {
    throw new Error(`Element was not found: ${selector}`, {
      cause: error,
    });
  }

  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`Element was not found: ${selector}`);
  }

  return element;
}

function writeSelectedElement(element?: SelectedElement): void {
  lastSelectedElement = element;
}

function readSelectedElement(): SelectedElement | undefined {
  return lastSelectedElement;
}

type LastConnection = {
  readonly from: FlowchartEdgeEndpoint;
  readonly to: FlowchartEdgeEndpoint;
};

let lastConnection: LastConnection | undefined;
let lastEdgeCount = 0;
let lastSelectedElement: SelectedElement | undefined;

function toBrowserTestDiagram(): FlowchartDiagram {
  return {
    createdAt: "2026-07-07T00:00:00.000Z",
    direction: "LR",
    edges: [],
    groups: [
      { id: "group_alpha", label: "Alpha", order: 1 },
      { id: "group_beta", label: "Beta", order: 2 },
    ],
    id: "browser-test-diagram",
    nodes: [
      {
        groupId: "group_alpha",
        id: "node_alpha",
        label: "Alpha node",
        order: 1,
        position: { x: 120, y: 120 },
        shape: "process",
      },
      {
        id: "node_target",
        label: "Target node",
        order: 2,
        position: { x: 430, y: 130 },
        shape: "process",
      },
      {
        groupId: "group_beta",
        id: "node_beta",
        label: "Beta node",
        order: 3,
        position: { x: 700, y: 130 },
        shape: "process",
      },
    ],
    title: "Browser connection test",
    type: "flowchart",
    updatedAt: "2026-07-07T00:00:00.000Z",
  };
}

function toBrowserTestDiagramWithGroupEdge(): FlowchartDiagram {
  return {
    ...toBrowserTestDiagram(),
    edges: [
      {
        from: { id: "group_alpha", type: "group" },
        fromNodeId: "group_alpha",
        id: "edge_group_alpha_to_beta",
        label: "Group edge",
        order: 1,
        to: { id: "group_beta", type: "group" },
        toNodeId: "group_beta",
        type: "normal-arrow",
      },
    ],
  };
}

const connectionExpectations: readonly ConnectionExpectation[] = [
  // 引き始めた箱から離した箱へ、矢印が向く。どちらの側の点から引いても同じ。
  ...(["left", "right"] as const).flatMap((fromSide) =>
    (["left", "right"] as const).map((toSide) => ({
      from: { id: "node_target", type: "node" } as const,
      sourceSelector: `.react-flow__node-flow-node[data-id="node_target"] .react-flow__handle-${fromSide}`,
      targetSelector: `.react-flow__node-flow-node[data-id="node_alpha"] .react-flow__handle-${toSide}`,
      to: { id: "node_alpha", type: "node" } as const,
    })),
  ),
  {
    from: { id: "group_alpha", type: "group" },
    sourceSelector:
      '.react-flow__node-flow-group-anchor[data-id$="group_alpha"] .flow-group-anchor-handle.source',
    targetSelector: '.react-flow__node-flow-node[data-id="node_target"] .react-flow__handle-left',
    to: { id: "node_target", type: "node" },
  },
  {
    from: { id: "node_target", type: "node" },
    sourceSelector: '.react-flow__node-flow-node[data-id="node_target"] .react-flow__handle-right',
    targetSelector:
      '.react-flow__node-flow-group-anchor[data-id$="group_beta"] .flow-group-anchor-handle.source',
    to: { id: "group_beta", type: "group" },
  },
  {
    from: { id: "group_alpha", type: "group" },
    sourceSelector:
      '.react-flow__node-flow-group-anchor[data-id$="group_alpha"] .flow-group-anchor-handle.source',
    targetSelector:
      '.react-flow__node-flow-group-anchor[data-id$="group_beta"] .flow-group-anchor-handle.source',
    to: { id: "group_beta", type: "group" },
  },
];
