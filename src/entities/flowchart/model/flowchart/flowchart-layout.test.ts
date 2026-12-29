import { describe, expect, it } from "vite-plus/test";
import { toEdgeDisplayLines } from "./c4-labels";
import { layoutFlowchart } from "./flowchart-layout";
import { toFlowEdgeLabelSize, toFlowNodeSize } from "./flowchart-node-geometry";
import type { FlowchartDiagram, FlowchartEdge, FlowchartDirection } from "../studio-file/types";

describe("flowchart auto layout", () => {
  it.each([
    { direction: "TB", axis: "y", sign: 1 },
    { direction: "BT", axis: "y", sign: -1 },
    { direction: "LR", axis: "x", sign: 1 },
    { direction: "RL", axis: "x", sign: -1 },
  ] as const)("orders a chain by connections in $direction", ({ direction, axis, sign }) => {
    const input = makeDiagram(direction);
    const result = layoutFlowchart(input);
    expect(getNode(result, "B").position[axis] * sign).toBeGreaterThan(
      getNode(result, "A").position[axis] * sign,
    );
    expect(getNode(result, "C").position[axis] * sign).toBeGreaterThan(
      getNode(result, "B").position[axis] * sign,
    );
    expect(result.edges).toEqual(input.edges);
    expect(input.nodes.every((node) => node.position.x === 0)).toBe(true);
    expect(layoutFlowchart(result)).toEqual(result);
  });

  it("separates wide labels, branches, cycles, self loops and disconnected nodes", () => {
    const input = makeDiagram("TB");
    const diagram = {
      ...input,
      nodes: input.nodes.map((node) => ({
        ...node,
        label: "とても長い説明が書かれた処理のノードです",
      })),
      edges: [
        ...input.edges,
        toNodeEdge(input.edges[0], "back", ["C", "A"]),
        toNodeEdge(input.edges[0], "self", ["B", "B"]),
      ],
    };
    expect.hasAssertions();
    assertNoOverlap(layoutFlowchart(diagram));
  });

  it("keeps sibling groups separate and honors nested group directions", () => {
    const input = makeDiagram("LR");
    const diagram: FlowchartDiagram = {
      ...input,
      groups: [
        { id: "outer", label: "Outer", order: 0 },
        { id: "left", label: "Left", order: 1, parentGroupId: "outer", direction: "BT" },
        { id: "right", label: "Right", order: 2 },
      ],
      nodes: input.nodes.map((node) =>
        Object.assign({}, node, { groupId: groupAssignments[node.id] }),
      ),
    };
    const result = layoutFlowchart(diagram);
    const a = getNode(result, "A");
    const b = getNode(result, "B");
    const c = getNode(result, "C");
    expect(a.position.y).toBeGreaterThan(b.position.y);
    expect(c.position.x).toBeGreaterThan(a.position.x + 140 + 72);
    expect(result.groups).toEqual(diagram.groups);
    assertNoOverlap(result);
  });

  it("supports edges attached to groups", () => {
    const input = makeDiagram("LR");
    const diagram: FlowchartDiagram = {
      ...input,
      groups: [{ id: "group", label: "Group", order: 0 }],
      nodes: input.nodes.map((node) => ({
        ...node,
        groupId: singleGroupAssignments[node.id],
      })),
      edges: [{ ...input.edges[0], from: { id: "group", type: "group" } }],
    };
    const result = layoutFlowchart(diagram);
    expect(getNode(result, "B").position.x).toBeGreaterThan(getNode(result, "A").position.x + 140);
    assertNoOverlap(result);
  });
});

describe("flowchart compact layout", () => {
  it("folds a long chain so that the diagram is not much wider than the screen", () => {
    const result = layoutFlowchart(makeChain(16));
    const bounds = toBounds(result);
    expect(bounds.width / bounds.height).toBeGreaterThan(0.8);
    expect(bounds.width / bounds.height).toBeLessThan(2.5);
    assertNoOverlap(result);
  });

  it("puts the node with the most arrows near the middle", () => {
    const incoming = ["a", "b", "c"].map((leaf) => [leaf, "hub"] as const);
    const outgoing = ["d", "e", "f", "g", "h"].map((leaf) => ["hub", leaf] as const);
    const diagram = makeGraph(
      ["hub", "a", "b", "c", "d", "e", "f", "g", "h"],
      [...incoming, ...outgoing],
    );
    const result = layoutFlowchart(diagram);
    const bounds = toBounds(result);
    const hub = getNode(result, "hub");
    const size = toFlowNodeSize(hub.shape, hub.label);
    const center = { x: hub.position.x + size.width / 2, y: hub.position.y + size.height / 2 };
    expect(Math.abs(center.x - (bounds.left + bounds.width / 2))).toBeLessThan(bounds.width / 4);
    expect(Math.abs(center.y - (bounds.top + bounds.height / 2))).toBeLessThan(bounds.height / 4);
    assertNoOverlap(result);
  });

  it("keeps a direction written on a group", () => {
    const chain = makeChain(7);
    const result = layoutFlowchart({
      ...chain,
      groups: [{ id: "lane", label: "Lane", order: 0, direction: "LR" }],
      nodes: chain.nodes.map((node) => Object.assign({}, node, { groupId: "lane" })),
    });
    const ys = new Set(result.nodes.map((node) => node.position.y));
    expect(ys.size).toBe(1);
  });
});

/** 一列につながるノード。 */
function makeChain(count: number): FlowchartDiagram {
  const ids = Array.from({ length: count }, (_, index) => `N${String(index)}`);
  return makeGraph(
    ids,
    ids.slice(1).map((id, index) => [`N${String(index)}`, id] as const),
  );
}

function makeGraph(
  ids: readonly string[],
  links: readonly (readonly [string, string])[],
): FlowchartDiagram {
  return {
    ...makeDiagram("LR"),
    nodes: ids.map((id, order) => ({
      id,
      order,
      label: `処理 ${id}`,
      shape: "process",
      position: { x: 0, y: 0 },
    })),
    edges: links.map(([from, to], order) => ({
      id: `link_${String(order)}`,
      from: { id: from, type: "node" },
      to: { id: to, type: "node" },
      order,
      type: "normal-arrow",
      label: "",
    })),
  };
}

function toBounds(diagram: FlowchartDiagram) {
  const boxes = diagram.nodes.map((node) => ({
    ...node.position,
    ...toFlowNodeSize(node.shape, node.label),
  }));
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  return {
    height: Math.max(...boxes.map((box) => box.y + box.height)) - top,
    left,
    top,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - left,
  };
}

function makeDiagram(direction: FlowchartDirection): FlowchartDiagram {
  return {
    id: "test",
    type: "flowchart",
    direction,
    title: "Test",
    createdAt: "now",
    updatedAt: "now",
    nodes: ["C", "A", "B", "unconnected"].map((id, order) => ({
      id,
      order,
      label: id,
      shape: "process",
      position: { x: 0, y: 0 },
    })),
    edges: [
      ["A", "B"],
      ["B", "C"],
    ].map(([from, to], order) => ({
      id: `edge_${order}`,
      from: { id: from, type: "node" },
      to: { id: to, type: "node" },
      order,
      type: "normal-arrow",
      label: "",
    })),
  };
}

function assertNoOverlap(diagram: FlowchartDiagram) {
  for (const [index, node] of diagram.nodes.entries()) {
    const size = toFlowNodeSize(node.shape, node.label);
    for (const other of diagram.nodes.slice(index + 1)) {
      const otherSize = toFlowNodeSize(other.shape, other.label);
      const separate =
        node.position.x + size.width <= other.position.x ||
        other.position.x + otherSize.width <= node.position.x ||
        node.position.y + size.height <= other.position.y ||
        other.position.y + otherSize.height <= node.position.y;
      expect(separate, `${node.id} overlaps ${other.id}`).toBe(true);
    }
  }
}

const groupAssignments: Readonly<Record<string, string>> = {
  A: "left",
  B: "left",
  C: "right",
  unconnected: "left",
};
const singleGroupAssignments: Readonly<Record<string, string>> = { A: "group" };
function getNode(diagram: FlowchartDiagram, id: string) {
  const node = diagram.nodes.find((candidate) => candidate.id === id);
  if (node === undefined) throw new Error(`Missing node ${id}`);
  return node;
}

describe("flowchart auto layout without changes or contents", () => {
  it("arranges the other nodes when a group has nothing in it", () => {
    const input = makeDiagram("LR");
    const diagram = { ...input, groups: [{ id: "empty", label: "空", order: 0 }] };
    expect(layoutFlowchart(diagram).nodes).toEqual(layoutFlowchart(input).nodes);
    expect.hasAssertions();
    assertNoOverlap(layoutFlowchart(diagram));
  });

  it("returns the same diagram when it is already arranged", () => {
    const arranged = layoutFlowchart(makeDiagram("LR"));
    expect(layoutFlowchart(arranged)).toBe(arranged);
  });
});

describe("toFlowEdgeLabelSize", () => {
  it("長い行はキャンバスと同じ最大の幅で折り返し、折り返した行の数だけ高くする", () => {
    const short = toFlowEdgeLabelSize(toEdgeDisplayLines({ label: "読む", technology: "SQL" }));
    const long = toFlowEdgeLabelSize(
      toEdgeDisplayLines({
        label: "学習データを同期する",
        technology: "JSON/HTTPS, ngrok か Cloudflare Tunnel 経由で、とても長い技術の説明を書く",
      }),
    );

    expect(short.width).toBeLessThan(100);
    expect(long.width).toBeLessThanOrEqual(260);
    expect(long.height).toBeGreaterThan(short.height);
  });

  it("改行した行は、技術の行と違って1行目と同じ大きさにする", () => {
    const one = toFlowEdgeLabelSize(toEdgeDisplayLines({ label: "在庫を確かめる" }));
    const two = toFlowEdgeLabelSize(toEdgeDisplayLines({ label: "注文\n在庫を確かめる" }));
    const withTechnology = toFlowEdgeLabelSize(
      toEdgeDisplayLines({ label: "注文", technology: "在庫を確かめる" }),
    );

    expect(two.width).toBe(one.width);
    expect(two.height).toBe(one.height + 16);
    expect(withTechnology.height).toBeLessThan(two.height);
  });

  it("ラベルがなければ大きさを持たない", () => {
    expect(toFlowEdgeLabelSize([])).toEqual({ height: 0, width: 0 });
  });
});

function toNodeEdge(
  edge: FlowchartEdge,
  id: string,
  [from, to]: readonly [string, string],
): FlowchartEdge {
  return { ...edge, from: { id: from, type: "node" }, id, to: { id: to, type: "node" } };
}
