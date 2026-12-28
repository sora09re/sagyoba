import { describe, expect, it } from "vite-plus/test";
import {
  flowchartGroupPadding,
  toFlowchartGroupTopPadding,
} from "../model/flowchart-group-geometry";
import { layoutFlowchart } from "../model/flowchart-layout";
import type { FlowchartDiagram, FlowchartGroup } from "../model/types";
import {
  findContainingGroupId,
  toGroupAnchorNodes,
  toGroupBoundsList,
  toNodeCenter,
} from "./flow-group-layout";

const diagram: FlowchartDiagram = {
  createdAt: "2026-07-05T00:00:00.000Z",
  direction: "TB",
  edges: [],
  groups: [{ id: "group-1", label: "Group", order: 1 }],
  id: "diagram-1",
  nodes: [
    {
      groupId: "group-1",
      id: "node-1",
      label: "Node 1",
      order: 1,
      position: { x: 100, y: 100 },
      shape: "process",
    },
    {
      id: "node-2",
      label: "Node 2",
      order: 2,
      position: { x: 420, y: 420 },
      shape: "process",
    },
  ],
  title: "Diagram",
  type: "flowchart",
  updatedAt: "2026-07-05T00:00:00.000Z",
};

describe("flow group layout", () => {
  it("finds a group from a node center point", () => {
    const boundsList = toGroupBoundsList(diagram);

    expect(findContainingGroupId(boundsList, toNodeCenter({ x: 120, y: 120 }))).toBe("group-1");
    expect(findContainingGroupId(boundsList, toNodeCenter({ x: 420, y: 420 }))).toBeUndefined();
  });

  it("calculates group bounds around grouped nodes", () => {
    expect(toGroupBoundsList(diagram)[0]).toMatchObject({
      groupId: "group-1",
      height: 114,
      width: 212,
      x: 64,
      y: 64,
    });
  });

  it("expands group bounds around long grouped node labels", () => {
    const bounds = toGroupBoundsList({
      ...diagram,
      nodes: [
        {
          ...diagram.nodes[0],
          label: "This is a very long grouped node label",
        },
        diagram.nodes[1],
      ],
    })[0];

    expect(bounds).toBeDefined();
    expect(bounds.x + bounds.width).toBeGreaterThan(100 + 140 + 36);
    expect(bounds.width).toBeGreaterThan(212);
  });
});

describe("nested flow group layout", () => {
  it("calculates parent group bounds around child groups", () => {
    const boundsList = toGroupBoundsList({
      ...diagram,
      groups: [
        { id: "group-1", label: "Parent", order: 1 },
        { id: "group-2", label: "Child", order: 2, parentGroupId: "group-1" },
      ],
      nodes: [{ ...diagram.nodes[0], groupId: "group-2" }, diagram.nodes[1]],
    });

    expect(boundsList.find((bounds) => bounds.groupId === "group-2")).toMatchObject({
      height: 114,
      width: 212,
      x: 64,
      y: 64,
    });
    expect(boundsList.find((bounds) => bounds.groupId === "group-1")).toMatchObject({
      height: 186,
      width: 284,
      x: 28,
      y: 28,
    });
  });

  it("prefers the innermost group when group bounds overlap", () => {
    const boundsList = toGroupBoundsList({
      ...diagram,
      groups: [
        { id: "group-1", label: "Parent", order: 1 },
        { id: "group-2", label: "Child", order: 2, parentGroupId: "group-1" },
      ],
      nodes: [{ ...diagram.nodes[0], groupId: "group-2" }, diagram.nodes[1]],
    });

    expect(findContainingGroupId(boundsList, toNodeCenter({ x: 120, y: 120 }))).toBe("group-2");
  });
});

describe("flow group anchor nodes", () => {
  it("creates a group anchor node over the group bounds", () => {
    expect(toGroupAnchorNodes(diagram)[0]).toMatchObject({
      draggable: false,
      handles: [
        { height: 10, id: "source-top", position: "top", type: "source", width: 10, x: 101, y: -5 },
        {
          height: 10,
          id: "source-right",
          position: "right",
          type: "source",
          width: 10,
          x: 207,
          y: 52,
        },
        {
          height: 10,
          id: "source-bottom",
          position: "bottom",
          type: "source",
          width: 10,
          x: 101,
          y: 109,
        },
        {
          height: 10,
          id: "source-left",
          position: "left",
          type: "source",
          width: 10,
          x: -5,
          y: 52,
        },
      ],
      height: 114,
      id: "group_anchor_group-1",
      initialHeight: 114,
      initialWidth: 212,
      position: { x: 64, y: 64 },
      selectable: false,
      style: {
        height: 114,
        width: 212,
      },
      type: "flow-group-anchor",
      width: 212,
    });
  });
});

describe("group label space", () => {
  // 見本の「Customer's computer」のように、技術が長く折り返すデプロイメントノードの中に、別のノードを入れた図。
  const computerGroup = {
    id: "computer",
    label: "Customer's computer",
    order: 1,
    technology: "Microsoft Windows or Apple macOS",
  };
  const nestedGroups: FlowchartGroup[] = [
    computerGroup,
    {
      id: "browser",
      label: "Web Browser",
      order: 2,
      parentGroupId: "computer",
      technology: "Chrome, Firefox, Safari, or Edge",
    },
  ];
  const nested = layoutFlowchart({
    ...diagram,
    direction: "LR",
    groups: nestedGroups,
    mode: "c4-deployment",
    nodes: [
      {
        groupId: "browser",
        id: "ui",
        kind: "c4-container",
        label: "UI",
        order: 1,
        position: { x: 0, y: 0 },
        shape: "event",
        technology: "JavaScript and Angular",
      },
    ],
  });

  it("moves the content below a wrapped deployment node label", () => {
    const boundsList = toGroupBoundsList(nested);
    const top = Math.min(...boundsList.map((bounds) => bounds.y));
    const left = Math.min(...boundsList.map((bounds) => bounds.x));
    const topPadding = toFlowchartGroupTopPadding(
      computerGroup,
      nestedGroups,
      "c4-deployment",
      Math.max(...boundsList.map((bounds) => bounds.width)),
    );

    expect(topPadding).toBeGreaterThan(flowchartGroupPadding);
    // 子の枠（とその上へはみ出すラベル）は、親のラベルの高さの分だけ下にある。左右の余白は変わらない。
    expect(
      boundsList.map((bounds) => ({ dx: bounds.x - left, dy: bounds.y - top, id: bounds.groupId })),
    ).toEqual([
      { dx: 0, dy: 0, id: "computer" },
      { dx: flowchartGroupPadding, dy: topPadding, id: "browser" },
    ]);
  });

  it("改行した枠の名前の分だけ、上の余白を広げる", () => {
    const [one = 0, two = 0, three = 0] = ["注文", "注文\nシステム", "注文\nシステム\n本番"].map(
      (label) => toFlowchartGroupTopPadding({ id: "g", label }, [], undefined, 200),
    );

    expect(one).toBe(flowchartGroupPadding);
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
  });

  it("keeps the usual padding for one-line labels in other modes", () => {
    expect(
      toFlowchartGroupTopPadding({ id: "g", label: "注文システム" }, [], "c4-container", 200),
    ).toBe(flowchartGroupPadding);
  });
});
