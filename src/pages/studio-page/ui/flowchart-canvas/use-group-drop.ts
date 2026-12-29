import { useRef, useState } from "react";
import type { FlowchartDiagram } from "@/entities/flowchart";
import type { NodePositionUpdate } from "../../model/flowchart-editor/use-node-position-draft";
import type { FlowCanvasElement } from "./flow-canvas-types";
import {
  idleGroupDragState,
  toGroupDragState,
  toGroupDrop,
  toPointer,
  type GroupDragInput,
} from "./flow-group-drag-state";
import { toDragPreviewDiagram } from "./flow-group-drop";
import { toGroupBoundsList, type FlowGroupBounds } from "./flow-group-layout";
import { toNodePositionUpdates } from "./flow-node-position-updates";

type UseGroupDropInput = {
  readonly diagram: FlowchartDiagram;
  readonly onBeginNodeMove: () => void;
  readonly onCommitNodePositions: (updates: readonly NodePositionUpdate[]) => void;
};

type LastDrag = Pick<GroupDragInput, "node" | "nodes" | "pointer">;

const noLastDrag: LastDrag | undefined = undefined;

export function useGroupDrop({
  diagram,
  onBeginNodeMove,
  onCommitNodePositions,
}: UseGroupDropInput) {
  // ドラッグ中は動かす前の枠の大きさで判定し、離してから計算し直す。
  const groupBoundsListRef = useRef<readonly FlowGroupBounds[]>([]);
  const lastDragRef = useRef(noLastDrag);
  const [dragState, setDragState] = useState(idleGroupDragState);
  const toInput = (drag: LastDrag): GroupDragInput => ({
    ...drag,
    boundsList: groupBoundsListRef.current,
    diagram,
  });

  const handleGroupNodeDragStart = (_event: unknown, node: FlowCanvasElement) => {
    if (node.type !== "flow-node") {
      return;
    }

    onBeginNodeMove();
    groupBoundsListRef.current = toGroupBoundsList(diagram);
  };
  const handleGroupNodeDrag = (
    event: unknown,
    node: FlowCanvasElement,
    nodes: readonly FlowCanvasElement[],
  ) => {
    const drag = { node, nodes, pointer: toPointer(event) ?? lastDragRef.current?.pointer };

    lastDragRef.current = drag;
    setDragState(toGroupDragState(toInput(drag)));
  };
  const handleGroupNodeDragStop = (
    _event: unknown,
    node: FlowCanvasElement,
    nodes: readonly FlowCanvasElement[],
  ) => {
    const drop = toGroupDrop(toInput({ node, nodes, pointer: undefined }));

    onCommitNodePositions(toNodePositionUpdates([node, ...nodes], drop));
    groupBoundsListRef.current = [];
    lastDragRef.current = undefined;
    setDragState(idleGroupDragState);
  };

  return {
    dropHint: dragState.hint,
    dropTargetGroupId: dragState.targetGroupId,
    /** ドラッグ中は、所属グループの枠がノードを追って広がった図。それ以外はそのままの図。 */
    groupPreviewDiagram: toDragPreviewDiagram(diagram, dragState.positionByNodeId),
    handleGroupNodeDrag,
    handleGroupNodeDragStart,
    handleGroupNodeDragStop,
    handleSelectionDrag: (event: unknown, nodes: readonly FlowCanvasElement[]) => {
      if (nodes[0] !== undefined) handleGroupNodeDrag(event, nodes[0], nodes);
    },
    handleSelectionDragStart: (event: unknown, nodes: readonly FlowCanvasElement[]) => {
      if (nodes[0] !== undefined) handleGroupNodeDragStart(event, nodes[0]);
    },
    handleSelectionDragStop: (event: unknown, nodes: readonly FlowCanvasElement[]) => {
      if (nodes[0] !== undefined) handleGroupNodeDragStop(event, nodes[0], nodes);
    },
  };
}
