import { Position, type NodeHandle } from "@xyflow/react";
import { byOrder } from "../../../shared/lib/ordered-items";
import {
  flowchartGroupPadding,
  toFlowchartGroupTopPadding,
} from "../model/flowchart-group-geometry";
import {
  toFlowchartNodeCenter,
  toFlowchartNodeSize,
  toFlowNodeCenter,
} from "../model/flowchart-node-geometry";
import type { FlowchartDiagram, FlowchartPosition } from "../model/types";
import type { FlowGroupAnchorNode } from "./flow-group-anchor";
import { toFlowGroupAnchorId } from "./flow-group-anchor-id";

const groupAnchorHandleSize = 10;

export type FlowGroupBounds = {
  readonly groupId: string;
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

type ContentBounds = {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
};

export function toGroupAnchorNodes(diagram: FlowchartDiagram): FlowGroupAnchorNode[] {
  const boundsByGroupId = toGroupBoundsList(diagram);

  return (diagram.groups ?? []).flatMap((group) => {
    const groupBounds = boundsByGroupId.find((bounds) => bounds.groupId === group.id);

    if (groupBounds === undefined) {
      return [];
    }

    return [
      {
        data: { label: group.label },
        draggable: false,
        height: groupBounds.height,
        handles: toGroupAnchorHandles(groupBounds.width, groupBounds.height),
        id: toFlowGroupAnchorId(group.id),
        initialHeight: groupBounds.height,
        initialWidth: groupBounds.width,
        // 測り直しを待つあいだも、枠につながる線を描けるようにする。
        measured: { height: groupBounds.height, width: groupBounds.width },
        position: {
          x: groupBounds.x,
          y: groupBounds.y,
        },
        selectable: false,
        style: {
          height: groupBounds.height,
          width: groupBounds.width,
        },
        type: "flow-group-anchor",
        width: groupBounds.width,
        zIndex: 2,
      },
    ];
  });
}

function toGroupAnchorHandles(width: number, height: number): NodeHandle[] {
  const handleOffset = groupAnchorHandleSize / 2;

  return [
    {
      height: groupAnchorHandleSize,
      id: "source-top",
      position: Position.Top,
      type: "source",
      width: groupAnchorHandleSize,
      x: width / 2 - handleOffset,
      y: -handleOffset,
    },
    {
      height: groupAnchorHandleSize,
      id: "source-right",
      position: Position.Right,
      type: "source",
      width: groupAnchorHandleSize,
      x: width - handleOffset,
      y: height / 2 - handleOffset,
    },
    {
      height: groupAnchorHandleSize,
      id: "source-bottom",
      position: Position.Bottom,
      type: "source",
      width: groupAnchorHandleSize,
      x: width / 2 - handleOffset,
      y: height - handleOffset,
    },
    {
      height: groupAnchorHandleSize,
      id: "source-left",
      position: Position.Left,
      type: "source",
      width: groupAnchorHandleSize,
      x: -handleOffset,
      y: height / 2 - handleOffset,
    },
  ];
}

export function toGroupBoundsList(diagram: FlowchartDiagram): FlowGroupBounds[] {
  const groups = diagram.groups ?? [];
  const boundsByGroupId = new Map<string, FlowGroupBounds>();

  for (const group of groups.toSorted(byOrder)) {
    toGroupBounds(diagram, group.id, boundsByGroupId);
  }

  return groups.flatMap((group) => {
    const bounds = boundsByGroupId.get(group.id);

    return bounds === undefined ? [] : [bounds];
  });
}

type NodeCenterSource = Pick<
  FlowchartDiagram["nodes"][number],
  "description" | "kind" | "label" | "shape" | "technology"
>;

/** ノードの中心。ノードの内容を渡すと、C4 の要素のように内容で大きさが変わるノードも正しく測る。 */
export function toNodeCenter(
  position: FlowchartPosition,
  node?: NodeCenterSource,
): {
  readonly x: number;
  readonly y: number;
} {
  return node === undefined
    ? toFlowNodeCenter(position)
    : toFlowchartNodeCenter({ ...node, position });
}

export function findContainingGroupId(
  boundsList: readonly FlowGroupBounds[],
  point: { readonly x: number; readonly y: number },
): string | undefined {
  return boundsList
    .filter((bounds) => containsPoint(bounds, point))
    .toSorted((left, right) => left.width * left.height - right.width * right.height)[0]?.groupId;
}

function toGroupBounds(
  diagram: FlowchartDiagram,
  groupId: string,
  boundsByGroupId: Map<string, FlowGroupBounds>,
): FlowGroupBounds | undefined {
  const cachedBounds = boundsByGroupId.get(groupId);

  if (cachedBounds !== undefined) {
    return cachedBounds;
  }

  const group = (diagram.groups ?? []).find((candidate) => candidate.id === groupId);

  if (group === undefined) {
    return undefined;
  }

  const contentBounds = toGroupContentBounds(diagram, group.id, boundsByGroupId);

  if (contentBounds === undefined) {
    return undefined;
  }

  const width = contentBounds.right - contentBounds.left + flowchartGroupPadding * 2;
  // ラベルが折り返して高くなる枠は、上の余白を広げて中身をラベルの下に収める。
  const topPadding = toFlowchartGroupTopPadding(group, diagram.groups ?? [], diagram.mode, width);
  const bounds = {
    groupId,
    height: contentBounds.bottom - contentBounds.top + topPadding + flowchartGroupPadding,
    width,
    x: contentBounds.left - flowchartGroupPadding,
    y: contentBounds.top - topPadding,
  };

  boundsByGroupId.set(groupId, bounds);

  return bounds;
}

function toGroupContentBounds(
  diagram: FlowchartDiagram,
  groupId: string,
  boundsByGroupId: Map<string, FlowGroupBounds>,
): ContentBounds | undefined {
  const nodeBounds = diagram.nodes
    .filter((node) => node.groupId === groupId)
    .map((node) => toNodeBounds(node));
  const childGroupBounds = (diagram.groups ?? [])
    .filter((group) => group.parentGroupId === groupId)
    .flatMap((group) => {
      const bounds = toGroupBounds(diagram, group.id, boundsByGroupId);

      return bounds === undefined ? [] : [toContentBounds(bounds)];
    });
  const contentBounds = [...nodeBounds, ...childGroupBounds];

  if (contentBounds.length === 0) {
    return undefined;
  }

  return {
    bottom: Math.max(...contentBounds.map((bounds) => bounds.bottom)),
    left: Math.min(...contentBounds.map((bounds) => bounds.left)),
    right: Math.max(...contentBounds.map((bounds) => bounds.right)),
    top: Math.min(...contentBounds.map((bounds) => bounds.top)),
  };
}

function toNodeBounds(node: FlowchartDiagram["nodes"][number]): ContentBounds {
  const size = toFlowchartNodeSize(node);

  return {
    bottom: node.position.y + size.height,
    left: node.position.x,
    right: node.position.x + size.width,
    top: node.position.y,
  };
}

function toContentBounds(bounds: FlowGroupBounds): ContentBounds {
  return {
    bottom: bounds.y + bounds.height,
    left: bounds.x,
    right: bounds.x + bounds.width,
    top: bounds.y,
  };
}

function containsPoint(
  bounds: FlowGroupBounds,
  point: { readonly x: number; readonly y: number },
): boolean {
  return (
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  );
}
