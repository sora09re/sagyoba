import { useState } from "react";
import {
  moveMindmapTopics,
  toMindmapBranchIds,
  type MindmapDiagram,
  type MindmapPlacement,
  type MindmapTopicLayout,
} from "../../../../entities/flowchart";
import { toEventPoint } from "../diagram-canvas/canvas-pointer";
import type {
  MindmapCanvasEditor,
  MindmapCanvasInstance,
  MindmapCanvasNode,
} from "./mindmap-canvas-types";
import { toMindmapDropTarget } from "./mindmap-drop";

type PointerEvent = MouseEvent | TouchEvent;

type MindmapDropInput = {
  readonly diagram: MindmapDiagram;
  readonly instance: MindmapCanvasInstance | undefined;
  readonly layouts: readonly MindmapTopicLayout[];
  readonly onEdit: MindmapCanvasEditor;
  readonly onMoved: () => void;
};

/** トピックをドラッグして、ほかのトピックの子や、前や後ろに移す。 */
export function useMindmapDrop({ diagram, instance, layouts, onEdit, onMoved }: MindmapDropInput) {
  const [dropTarget, setDropTarget] = useState<MindmapPlacement | undefined>();
  // 離しても図が変わらなかったときは、ドラッグ中の位置を捨てて元の位置に戻す。
  const [refusedDropCount, setRefusedDropCount] = useState(0);

  const toEdit = (event: PointerEvent, nodes: readonly MindmapCanvasNode[]) => {
    const point = toEventPoint(event);
    const topicIds = nodes.map((node) => node.id);
    const placement =
      instance === undefined || point === undefined
        ? undefined
        : toMindmapDropTarget(
            layouts,
            toMindmapBranchIds(diagram.mindmapModel.root, topicIds),
            instance.screenToFlowPosition(point, { snapToGrid: false }),
          );
    const edit = (current: MindmapDiagram) =>
      placement === undefined ? current : moveMindmapTopics(current, { placement, topicIds });
    return { edit, placement: edit(diagram) === diagram ? undefined : placement };
  };
  const handleDrag = (event: PointerEvent, nodes: readonly MindmapCanvasNode[]) => {
    const { placement } = toEdit(event, nodes);
    setDropTarget((shown) =>
      shown?.side === placement?.side && shown?.topicId === placement?.topicId ? shown : placement,
    );
  };
  const handleDragStop = (event: PointerEvent, nodes: readonly MindmapCanvasNode[]) => {
    const { edit, placement } = toEdit(event, nodes);
    setDropTarget(undefined);
    if (placement === undefined) setRefusedDropCount((count) => count + 1);
    else void onEdit(edit).then(onMoved);
  };

  return { dropTarget, handleDrag, handleDragStop, refusedDropCount };
}
