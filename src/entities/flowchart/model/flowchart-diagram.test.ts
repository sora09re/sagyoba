import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import {
  addEdge,
  addNode,
  changeNodeColor,
  changeNodeKind,
  updateNodeDetails,
  changeNodeShape,
  moveNode,
  moveNodePosition,
  renameDiagram,
  renameNode,
  updateEdge,
} from "./flowchart-diagram";

describe("flowchart diagram updates", () => {
  it("renames a diagram", () => {
    expect(renameDiagram(sampleFlowchart, "注文システム").title).toBe("注文システム");
  });

  it("renames a node by id", () => {
    const diagram = renameNode(sampleFlowchart, {
      nodeId: "node_1",
      label: "応募を保存する",
    });

    expect(diagram.nodes[0].label).toBe("応募を保存する");
    expect(diagram.nodes[1].label).toBe("条件を満たすか");
  });

  it("changes a node shape by id", () => {
    const diagram = changeNodeShape(sampleFlowchart, {
      nodeId: "node_1",
      shape: "decision",
    });

    expect(diagram.nodes[0].shape).toBe("decision");
    expect(diagram.nodes[1].shape).toBe("decision");
  });

  it("moves a node position by id", () => {
    const diagram = moveNodePosition(sampleFlowchart, {
      nodeId: "node_1",
      x: 480,
      y: 240,
    });

    expect(diagram.nodes[0].position).toEqual({ x: 480, y: 240 });
  });

  it("updates an edge by id", () => {
    const diagram = updateEdge(sampleFlowchart, {
      edgeId: "edge_3",
      from: { id: "node_1", type: "node" },
      label: "Maybe",
      to: { id: "node_3", type: "node" },
      type: "normal-arrow",
    });

    expect(diagram.edges[2]).toMatchObject({
      from: { id: "node_1", type: "node" },
      label: "Maybe",
      to: { id: "node_3", type: "node" },
      type: "normal-arrow",
    });
  });
});

describe("editing one node", () => {
  const [target, ...others] = sampleFlowchart.nodes;
  const edits = [
    {
      name: "renameNode",
      changed: { label: "保存" },
      edit: (nodeId: string) => renameNode(sampleFlowchart, { label: "保存", nodeId }),
    },
    {
      name: "updateNodeDetails",
      changed: { description: "説明", technology: "Go" },
      edit: (nodeId: string) =>
        updateNodeDetails(sampleFlowchart, { description: "説明", nodeId, technology: "Go" }),
    },
    {
      name: "changeNodeShape",
      changed: { shape: "database" },
      edit: (nodeId: string) => changeNodeShape(sampleFlowchart, { nodeId, shape: "database" }),
    },
    {
      name: "changeNodeColor",
      changed: { color: "blue" },
      edit: (nodeId: string) => changeNodeColor(sampleFlowchart, { color: "blue", nodeId }),
    },
    {
      name: "changeNodeKind",
      changed: { kind: "c4-database", shape: "database" },
      edit: (nodeId: string) => changeNodeKind(sampleFlowchart, { kind: "c4-database", nodeId }),
    },
    {
      name: "moveNodePosition",
      changed: { position: { x: 480, y: 240 } },
      edit: (nodeId: string) => moveNodePosition(sampleFlowchart, { nodeId, x: 480, y: 240 }),
    },
  ] as const;

  it.each(edits)("$name changes only the given node", ({ changed, edit }) => {
    expect(edit(target.id)).toEqual({
      ...sampleFlowchart,
      nodes: [{ ...target, ...changed }, ...others],
    });
  });

  it.each(edits)("$name changes nothing for an unknown node", ({ edit }) => {
    expect(edit("missing")).toEqual(sampleFlowchart);
  });
});

describe("flowchart diagram ordering", () => {
  it("moves a node up by swapping orders", () => {
    const diagram = moveNode(sampleFlowchart, {
      direction: "up",
      nodeId: "node_2",
    });

    expect(diagram.nodes.find((node) => node.id === "node_2")?.order).toBe(1);
    expect(diagram.nodes.find((node) => node.id === "node_1")?.order).toBe(2);
  });

  it("keeps a boundary node in place", () => {
    expect(
      moveNode(sampleFlowchart, {
        direction: "up",
        nodeId: "node_1",
      }),
    ).toBe(sampleFlowchart);
  });
});

describe("flowchart diagram creation", () => {
  it("adds a node with an available id and next order", () => {
    const diagram = addNode(sampleFlowchart);

    expect(diagram.nodes.at(-1)).toMatchObject({
      id: "node_5",
      label: "新しいノード",
      order: 5,
      shape: "process",
    });
  });

  it("adds a node at the requested position", () => {
    const diagram = addNode(sampleFlowchart, {
      position: { x: 320, y: 240 },
    });

    expect(diagram.nodes.at(-1)?.position).toEqual({ x: 320, y: 240 });
  });

  it("adds an edge between specified nodes", () => {
    const diagram = addEdge(sampleFlowchart, {
      from: { id: "node_2", type: "node" },
      to: { id: "node_4", type: "node" },
    });

    expect(diagram.edges.at(-1)).toMatchObject({
      from: { id: "node_2", type: "node" },
      id: "edge_4",
      label: "",
      order: 4,
      to: { id: "node_4", type: "node" },
      type: "normal-arrow",
    });
  });

  it.each([
    { from: "missing", to: "node_4" },
    { from: "node_2", to: "missing" },
  ])("keeps the diagram when connecting $from to $to", ({ from, to }) => {
    expect(
      addEdge(sampleFlowchart, {
        from: { id: from, type: "node" },
        to: { id: to, type: "node" },
      }),
    ).toBe(sampleFlowchart);
  });
});

describe("flowchart diagram group edge creation", () => {
  it("adds an edge between a group and a node", () => {
    const diagram = addEdge(
      {
        ...sampleFlowchart,
        groups: [{ id: "screening", label: "Screening", order: 1 }],
      },
      {
        from: { id: "screening", type: "group" },
        to: { id: "node_4", type: "node" },
      },
    );

    expect(diagram.edges.at(-1)).toMatchObject({
      from: { id: "screening", type: "group" },
      to: { id: "node_4", type: "node" },
    });
  });

  it("adds an edge between groups", () => {
    const diagram = addEdge(
      {
        ...sampleFlowchart,
        groups: [
          { id: "screening", label: "Screening", order: 1 },
          { id: "interview", label: "Interview", order: 2 },
        ],
      },
      {
        from: { id: "screening", type: "group" },
        to: { id: "interview", type: "group" },
      },
    );

    expect(diagram.edges.at(-1)).toMatchObject({
      from: { id: "screening", type: "group" },
      to: { id: "interview", type: "group" },
    });
  });
});

describe("C4 element editing", () => {
  it.each([
    ["c4-context", "c4-person", "利用者", "terminal"],
    ["c4-container", "c4-person", "利用者", "terminal"],
    ["c4-component", "c4-component", "コンポーネント", "event"],
  ] as const)("adds the first C4 element kind for %s diagrams", (mode, kind, label, shape) => {
    const diagram = addNode({ ...sampleFlowchart, mode });

    expect(diagram.nodes.at(-1)).toMatchObject({ kind, label, shape });
  });

  it("changes a C4 element kind and shape together", () => {
    const diagram = changeNodeKind(
      {
        ...sampleFlowchart,
        mode: "c4-container",
        nodes: [{ ...sampleFlowchart.nodes[0], kind: "c4-container" }],
      },
      { kind: "c4-database", nodeId: "node_1" },
    );

    expect(diagram.nodes[0]).toMatchObject({ kind: "c4-database", shape: "database" });
  });

  it("replaces the default name when the C4 element kind changes", () => {
    const added = addNode({ ...sampleFlowchart, mode: "c4-container" });
    const nodeId = "node_5";
    const diagram = changeNodeKind(added, { kind: "c4-queue", nodeId });

    expect(diagram.nodes[4]).toMatchObject({ id: nodeId, kind: "c4-queue", label: "キュー" });
    expect(
      changeNodeKind(renameNode(diagram, { label: "通知キュー", nodeId }), {
        kind: "c4-database",
        nodeId,
      }).nodes[4].label,
    ).toBe("通知キュー");
  });

  it("updates only the given C4 details", () => {
    const base = updateNodeDetails(sampleFlowchart, {
      description: "注文を受け付ける",
      nodeId: "node_1",
      technology: "Node.js",
    });
    const diagram = updateNodeDetails(base, { nodeId: "node_1", technology: "Go" });

    expect(diagram.nodes[0]).toMatchObject({ description: "注文を受け付ける", technology: "Go" });
    expect(diagram.nodes[1]).toEqual(sampleFlowchart.nodes[1]);
  });

  it("updates the technology of an edge", () => {
    const diagram = updateEdge(sampleFlowchart, { edgeId: "edge_1", technology: "HTTPS" });

    expect(diagram.edges[0]).toMatchObject({ label: "", technology: "HTTPS" });
  });
});
