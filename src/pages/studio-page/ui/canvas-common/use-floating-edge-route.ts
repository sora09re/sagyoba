import {
  Position,
  useInternalNode,
  useStore,
  type InternalNode,
  type Node,
  type ReactFlowState,
} from "@xyflow/react";
import {
  containsPoint,
  findConnectionTarget,
  type FlowEdgeBox,
  type FlowEdgeRoute,
} from "../../../../shared/ui/canvas";
import { toFlowEdgeOutline } from "./flow-edge-outline";
import { toFloatingEdgeRoute } from "./flow-edge-routing";
import type { DiagramPoint } from "../../../../shared/lib/diagram-core";

const labelGap = 6;
const noBoxes: readonly FlowEdgeBox[] = [];

function toSideAnchor(side: Position, gap: number): string {
  const anchors = {
    [Position.Bottom]: `translate(-50%, ${gap}px)`,
    [Position.Left]: `translate(calc(-100% - ${gap}px), -50%)`,
    [Position.Right]: `translate(${gap}px, -50%)`,
    [Position.Top]: `translate(-50%, calc(-100% - ${gap}px))`,
  } as const satisfies Record<Position, string>;

  return anchors[side];
}

/** ラベルの箱を、ラベルの点から見てどちらに置くか。指定がなければ中心を点に合わせる。 */
export function toLabelAnchor(side: Position | undefined, gap = labelGap): string {
  return side === undefined ? "translate(-50%, -50%)" : toSideAnchor(side, gap);
}

/**
 * 2つの箱を結ぶ線の道筋。obstacleType の種類のノードを、線がよける箱にする
 * （フローチャートはノード、クラス図はクラスの箱）。
 */
export function useFloatingEdgeRoute(
  source: string,
  target: string,
  parallelOffset: number,
  obstacleType = "flow-node",
): FlowEdgeRoute | undefined {
  const boxes = useEdgeEndBoxes(source, target);
  const obstacles = useStore(
    (state: ReactFlowState) => toObstacleBoxes(state, source, target, obstacleType),
    areSameBoxes,
  );

  return boxes === undefined
    ? undefined
    : toFloatingEdgeRoute(boxes.source, boxes.target, parallelOffset, obstacles);
}

/** 線の両端の箱。大きさがまだ分からないときは undefined。 */
export function useEdgeEndBoxes(
  source: string,
  target: string,
): { readonly source: FlowEdgeBox; readonly target: FlowEdgeBox } | undefined {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  const sourceBox = sourceNode === undefined ? undefined : toInternalNodeBox(sourceNode);
  const targetBox = targetNode === undefined ? undefined : toInternalNodeBox(targetNode);

  return sourceBox === undefined || targetBox === undefined
    ? undefined
    : { source: sourceBox, target: targetBox };
}

/**
 * 線を引いている途中の道筋。離したときにできる線と同じ形にする。
 * 箱やグループの中を指しているときは、それにつないだ形にする。どれも指していないときは、指している点へ引く。
 * 引き始めた箱の上にいるあいだは引かない。
 */
export function useConnectionRoute(
  source: InternalNode<Node>,
  target: InternalNode<Node> | null,
  pointer: DiagramPoint,
): FlowEdgeRoute | undefined {
  const targetId = useStore(
    (state: ReactFlowState) =>
      target?.id ?? findConnectionTarget(state.nodeLookup.values(), pointer, source),
  );
  const targetNode = useInternalNode(targetId ?? "");
  const obstacles = useStore(
    (state: ReactFlowState) =>
      targetId === undefined ? noBoxes : toObstacleBoxes(state, source.id, targetId, "flow-node"),
    areSameBoxes,
  );
  const sourceBox = toInternalNodeBox(source);
  const targetBox = targetNode === undefined ? toPointBox(pointer) : toInternalNodeBox(targetNode);

  if (targetNode === undefined && containsPoint(source, pointer)) {
    return undefined;
  }

  return sourceBox === undefined || targetBox === undefined
    ? undefined
    : toFloatingEdgeRoute(sourceBox, targetBox, 0, obstacles);
}

function toPointBox({ x, y }: DiagramPoint): FlowEdgeBox {
  return { height: 1, outline: "ellipse", width: 1, x: x - 0.5, y: y - 0.5 };
}

/** 線がよけるノード。線の両端のノードとグループの接続点は含めない。 */
function toObstacleBoxes(
  state: ReactFlowState,
  source: string,
  target: string,
  obstacleType: string,
): readonly FlowEdgeBox[] {
  const boxes: FlowEdgeBox[] = [];

  for (const node of state.nodeLookup.values()) {
    const box = node.type === obstacleType ? toInternalNodeBox(node) : undefined;

    if (box !== undefined && node.id !== source && node.id !== target) {
      boxes.push(box);
    }
  }

  return boxes;
}

function areSameBoxes(left: readonly FlowEdgeBox[], right: readonly FlowEdgeBox[]): boolean {
  return (
    left.length === right.length &&
    left.every((box, index) => {
      const other = right[index];

      return (
        other !== undefined &&
        box.x === other.x &&
        box.y === other.y &&
        box.width === other.width &&
        box.height === other.height &&
        box.outline === other.outline
      );
    })
  );
}

function toInternalNodeBox(node: InternalNode<Node>): FlowEdgeBox | undefined {
  const { height, width } = node.measured;

  if (width === undefined || height === undefined) {
    return undefined;
  }

  return {
    height,
    outline: toFlowEdgeOutline(node.data.shape),
    width,
    x: node.internals.positionAbsolute.x,
    y: node.internals.positionAbsolute.y,
  };
}
