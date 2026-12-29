import type { FlowchartDiagram } from "@/entities/flowchart";
import type { FlowCanvasElement } from "./flow-canvas-types";
import {
  keepGroupsDrop,
  toFlowGroupDrop,
  toFlowGroupDropHint,
  type FlowGroupDrop,
  type FlowGroupDropHint,
} from "./flow-group-drop";
import { toNodeCenter, type FlowGroupBounds } from "./flow-group-layout";

type Point = { readonly x: number; readonly y: number };

export type GroupDropHintState = {
  readonly hint: FlowGroupDropHint;
  /** 画面上のカーソルの位置。 */
  readonly pointer: Point;
};

export type GroupDragState = {
  readonly hint: GroupDropHintState | undefined;
  readonly positionByNodeId: ReadonlyMap<string, Point>;
  readonly targetGroupId: string | undefined;
};

export type GroupDragInput = {
  readonly boundsList: readonly FlowGroupBounds[];
  readonly diagram: FlowchartDiagram;
  readonly node: FlowCanvasElement;
  readonly nodes: readonly FlowCanvasElement[];
  readonly pointer: Point | undefined;
};

export const idleGroupDragState: GroupDragState = {
  hint: undefined,
  positionByNodeId: new Map(),
  targetGroupId: undefined,
};

export function toGroupDrop({
  boundsList,
  diagram,
  node,
  nodes,
}: Omit<GroupDragInput, "pointer">): FlowGroupDrop {
  if (node.type !== "flow-node") {
    return keepGroupsDrop;
  }

  return toFlowGroupDrop({
    boundsList,
    diagram,
    draggedNodeIds: toDraggedNodeIds(node, nodes),
    point: toNodeCenter(node.position, node.data),
  });
}

/** ドラッグ中の案内、強調する枠、枠を広げるためのノードの位置を決める。 */
export function toGroupDragState(input: GroupDragInput): GroupDragState {
  const drop = toGroupDrop(input);
  const hint = toFlowGroupDropHint(input.diagram, drop);

  return {
    hint:
      hint === undefined || input.pointer === undefined
        ? undefined
        : { hint, pointer: input.pointer },
    positionByNodeId: toPositionByNodeId(input.node, input.nodes),
    targetGroupId: drop.targetGroupId,
  };
}

export function toPointer(event: unknown): Point | undefined {
  if (event instanceof MouseEvent) {
    return { x: event.clientX, y: event.clientY };
  }

  if (typeof TouchEvent !== "undefined" && event instanceof TouchEvent) {
    const touch = event.touches[0] ?? event.changedTouches[0];

    return touch === undefined ? undefined : { x: touch.clientX, y: touch.clientY };
  }

  return undefined;
}

function toDraggedNodeIds(node: FlowCanvasElement, nodes: readonly FlowCanvasElement[]): string[] {
  return [
    ...new Set([node, ...nodes].flatMap((item) => (item.type === "flow-node" ? [item.id] : []))),
  ];
}

function toPositionByNodeId(
  node: FlowCanvasElement,
  nodes: readonly FlowCanvasElement[],
): ReadonlyMap<string, Point> {
  return new Map(
    [node, ...nodes].flatMap((item) =>
      item.type === "flow-node" ? [[item.id, item.position] as const] : [],
    ),
  );
}
