import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { userEvent } from "vite-plus/test/browser/context";
import { describe, expect, it } from "vite-plus/test";
import {
  generateFlowchartMermaid,
  importFlowchartMermaid,
  type FlowchartDiagram,
} from "@/entities/flowchart";
import { FlowchartCanvas } from "./flowchart-canvas";
import { edgeRoutingFixtures } from "./flowchart-edge-routing-fixtures";
import { noopGroupActions } from "./flow-canvas-test-actions";
import "@mantine/core/styles.css";
import "../studio-page.css";

type Box = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};
type Point = { readonly x: number; readonly y: number };

/** 線の端がノードの外形の上にあるとみなす距離。 */
const outlineTolerance = 1.5;

describe("flowchart edge routing", () => {
  it.each(edgeRoutingFixtures)(
    "keeps the Mermaid export of $name and attaches every edge to its node and group outlines",
    async ({ expectedMermaid, source }) => {
      const diagram = await importFlowchartMermaid(source);
      const { container, root } = renderCanvas(diagram);

      try {
        await waitForEdges(container, diagram);
        for (const edge of readEdges(container)) {
          expectOnOutline(edge.start, readNodeBox(container, edge.source));
          expectOnOutline(edge.end, readNodeBox(container, edge.target));
        }
        // 書き出しは図のデータだけから作る。線の描き方を変える前と1文字も変わらないことを確かめる。
        expect(generateFlowchartMermaid(diagram)).toBe(expectedMermaid);
      } finally {
        root.unmount();
        container.remove();
      }
    },
  );

  it("connects an edge to the side that faces the other node, even after a drag", async () => {
    const diagram = await importFlowchartMermaid(findFixtureSource("c4Context"));
    const { container, root } = renderCanvas(diagram);

    try {
      await waitForEdges(container, diagram);
      // 「SES → 個人銀行顧客」は、右にある SES から左の顧客へ向かう。顧客の左に回り込まず、右側に入る。
      const customer = readNodeBox(container, "node_1");
      expect(readEdgeTo(container, "node_1").end.x).toBeGreaterThan(
        customer.x + customer.width / 2,
      );
      expectFacing(container, "node_1", "node_4");

      await userEvent.dragAndDrop(findNode(container, "node_1"), container, {
        steps: 10,
        targetPosition: { x: 700, y: 820 },
      });

      // 顧客を動かしても、線は動かした先の顧客の外形の、SES に向いた側に入る。
      await expect.poll(() => readNodeBox(container, "node_1").y).toBeGreaterThan(customer.y + 100);
      expectOnOutline(readEdgeTo(container, "node_1").end, readNodeBox(container, "node_1"));
      expectFacing(container, "node_1", "node_4");
    } finally {
      root.unmount();
      container.remove();
    }
  });

  it("separates edges in both directions between the same nodes and draws a self loop", async () => {
    const diagram = await importFlowchartMermaid(findFixtureSource("standard"));
    const { container, root } = renderCanvas(diagram);

    try {
      await waitForEdges(container, diagram);
      const edges = readEdges(container);
      const request = findEdge(edges, "user", "api");
      const response = findEdge(edges, "api", "user");
      const selfLoop = findEdge(edges, "api", "api");

      // 行きと戻りの線は重ならず、ラベルも別の場所に出る。
      expect(Math.abs(request.start.y - response.end.y)).toBeGreaterThan(20);
      expect(Math.abs(request.end.y - response.start.y)).toBeGreaterThan(20);
      // 自分自身への線は、ノードの上の辺から出て右の辺に戻る輪になる。
      const api = readNodeBox(container, "api");
      expect(selfLoop.start.y).toBeCloseTo(api.y, 0);
      expect(selfLoop.end.x).toBeCloseTo(api.x + api.width, 0);
    } finally {
      root.unmount();
      container.remove();
    }
  });
});

function findFixtureSource(name: (typeof edgeRoutingFixtures)[number]["name"]): string {
  const fixture = edgeRoutingFixtures.find((candidate) => candidate.name === name);

  if (fixture === undefined) {
    throw new Error(`Missing fixture ${name}`);
  }

  return fixture.source;
}

function renderCanvas(diagram: FlowchartDiagram) {
  const container = document.createElement("div");
  container.style.cssText = "height:900px;width:1400px;position:relative;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <CanvasHarness initialDiagram={diagram} />
    </MantineProvider>,
  );

  return { container, root };
}

export function CanvasHarness({ initialDiagram }: { readonly initialDiagram: FlowchartDiagram }) {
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
      onCommitNodePositions={(updates) => {
        setDiagram((current) => ({
          ...current,
          nodes: current.nodes.map((node) => {
            const update = updates.find((candidate) => candidate.nodeId === node.id);

            return update === undefined
              ? node
              : { ...node, position: { x: update.x, y: update.y } };
          }),
        }));
      }}
      onConnectElements={() => {}}
      onCreateNode={() => {}}
      onRemoveEdge={() => {}}
      onRemoveElements={() => {}}
      onSelectElement={() => {}}
    />
  );
}

async function waitForEdges(container: HTMLElement, diagram: FlowchartDiagram) {
  await expect.poll(() => readEdges(container).length).toBe(diagram.edges.length);
}

function readEdges(container: HTMLElement) {
  return [...container.querySelectorAll<SVGGElement>(".react-flow__edge")].flatMap((edge) => {
    const ends = readPathEnds(edge.querySelector(".react-flow__edge-path")?.getAttribute("d"));
    const [source, target] = (edge.getAttribute("aria-label") ?? "")
      .replace("Edge from ", "")
      .split(" to ");

    return ends === undefined || source === undefined || target === undefined
      ? []
      : [{ ...ends, source, target }];
  });
}

/** SVG のパスの最初の点と最後の点。 */
function readPathEnds(path: string | null | undefined) {
  const numbers = [...(path ?? "").matchAll(/-?\d+(?:\.\d+)?/gu)].map((match) => Number(match[0]));

  return numbers.length < 4
    ? undefined
    : {
        end: { x: numbers.at(-2) ?? 0, y: numbers.at(-1) ?? 0 },
        start: { x: numbers[0] ?? 0, y: numbers[1] ?? 0 },
      };
}

function findEdge(edges: ReturnType<typeof readEdges>, source: string, target: string) {
  const edge = edges.find(
    (candidate) => candidate.source === source && candidate.target === target,
  );

  if (edge === undefined) {
    throw new Error(`Missing edge ${source} -> ${target}`);
  }

  return edge;
}

function readEdgeTo(container: HTMLElement, target: string) {
  const edge = readEdges(container).find((candidate) => candidate.target === target);

  if (edge === undefined) {
    throw new Error(`Missing edge to ${target}`);
  }

  return edge;
}

function findNode(container: HTMLElement, id: string): HTMLElement {
  const node = container.querySelector(`.react-flow__node[data-id="${id}"]`);

  if (!(node instanceof HTMLElement)) {
    throw new TypeError(`Missing node ${id}`);
  }

  return node;
}

/** React Flow の座標でのノードの箱。ノードの transform に書かれた位置と、拡大前の大きさから求める。 */
function readNodeBox(container: HTMLElement, id: string): Box {
  const node = findNode(container, id);
  const [x = 0, y = 0] = [...node.style.transform.matchAll(/-?\d+(?:\.\d+)?/gu)].map((match) =>
    Number(match[0]),
  );

  return { height: node.offsetHeight, width: node.offsetWidth, x, y };
}

/** ノード `nodeId` に入る線の端が、相手のノード `otherId` に向いた側にあること。 */
function expectFacing(container: HTMLElement, nodeId: string, otherId: string) {
  const end = readEdgeTo(container, nodeId).end;
  const center = toCenter(readNodeBox(container, nodeId));
  const otherCenter = toCenter(readNodeBox(container, otherId));
  const facing =
    (end.x - center.x) * (otherCenter.x - center.x) +
    (end.y - center.y) * (otherCenter.y - center.y);

  expect(facing).toBeGreaterThan(0);
}

function toCenter(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function expectOnOutline(point: Point, box: Box) {
  const insideX =
    point.x >= box.x - outlineTolerance && point.x <= box.x + box.width + outlineTolerance;
  const insideY =
    point.y >= box.y - outlineTolerance && point.y <= box.y + box.height + outlineTolerance;
  const nearSide =
    Math.min(
      Math.abs(point.x - box.x),
      Math.abs(point.x - box.x - box.width),
      Math.abs(point.y - box.y),
      Math.abs(point.y - box.y - box.height),
    ) <= outlineTolerance;

  expect({ insideX, insideY, nearSide }).toEqual({ insideX: true, insideY: true, nearSide: true });
}
