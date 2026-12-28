import type { NodeChange } from "@xyflow/react";
import { useState } from "react";
import { moveClassDiagramElements } from "../model/class-diagram-editing";
import { moveClassesToNamespace } from "../model/class-diagram-namespaces";
import type { ClassDiagramModel } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";
import { roundPosition, toEventPoint, type StateDropHintState } from "../../../shared/ui/canvas";
import type {
  ClassCanvasEditor,
  ClassCanvasNode,
  ClassItemNode,
  ClassNamespaceNode,
} from "./class-canvas-types";
import {
  toClassNamespaceNodes,
  toNamespaceDrop,
  toShiftedPositions,
  type ClassNamespaceDrop,
  type ClassNamespaceNodesInput,
} from "./class-namespace-frames";

type NodeDragHandler = (
  event: unknown,
  node: ClassCanvasNode | undefined,
  nodes: readonly ClassCanvasNode[],
) => void;

type UseClassNamespaceDragInput = {
  readonly editable: boolean;
  readonly model: ClassDiagramModel;
  readonly onEdit: ClassCanvasEditor;
};

type DragHint = {
  readonly drop: ClassNamespaceDrop;
  readonly pointer: TextDiagramPosition | undefined;
};

/** クラス、付箋、枠のドラッグ。離すと枠に入るときは、その枠を目立たせる。 */
export function useClassNamespaceDrag({ editable, model, onEdit }: UseClassNamespaceDragInput) {
  const [dragHint, setDragHint] = useState<DragHint>();
  const toDrop = (
    frames: readonly ClassNamespaceNode[],
    node: ClassCanvasNode | undefined,
    nodes: readonly ClassCanvasNode[],
  ) => (editable ? toNamespaceDrop(frames, node, nodes) : undefined);

  return {
    hint: toHintState(dragHint),
    toFrames: (input: Omit<ClassNamespaceNodesInput, "dropTargetId">) =>
      toClassNamespaceNodes({ ...input, dropTargetId: dragHint?.drop.namespaceId }),
    /** ドラッグ中の処理。frames と items は、キャンバスに今出ているもの。 */
    toHandlers: (frames: readonly ClassNamespaceNode[], items: readonly ClassItemNode[]) => {
      const handleNodeDrag: NodeDragHandler = (event, node, nodes) => {
        const drop = toDrop(frames, node, nodes);
        setDragHint(drop === undefined ? undefined : { drop, pointer: toPointer(event) });
      };
      /** 動かしたものの位置と、入った枠を、1回の編集として保存する。 */
      const handleNodeDragStop: NodeDragHandler = (_event, node, nodes) => {
        const drop = toDrop(frames, node, nodes);
        const positions = toDroppedPositions(model, frames, items, nodes);
        setDragHint(undefined);
        void onEdit((current) => {
          const moved = moveClassDiagramElements(current, positions);
          return drop === undefined ? moved : moveClassesToNamespace(moved, drop);
        });
      };
      return { handleNodeDrag, handleNodeDragStop };
    },
  };
}

/** 枠は自分の位置を持たないので、枠を動かした分は、中のクラスと付箋の位置にする。 */
function toDroppedPositions(
  model: ClassDiagramModel,
  frames: readonly ClassNamespaceNode[],
  items: readonly ClassItemNode[],
  nodes: readonly ClassCanvasNode[],
): ReadonlyMap<string, TextDiagramPosition> {
  const positions = nodes.flatMap((node) => {
    if (node.type !== "class-namespace") return [[node.id, node.position] as const];
    const frame = frames.find(({ id }) => id === node.id);
    return frame === undefined ? [] : [...toShiftedPositions(model, frame, node.position, items)];
  });
  return new Map(positions.map(([id, position]) => [id, roundPosition(position)]));
}

/** 枠の位置の変化を、中のクラスと付箋の位置の変化にする。 */
export function toItemChanges(
  model: ClassDiagramModel,
  frames: readonly ClassNamespaceNode[],
  items: readonly ClassItemNode[],
  changes: readonly NodeChange<ClassCanvasNode>[],
): NodeChange<ClassItemNode>[] {
  return changes.flatMap((change): NodeChange<ClassItemNode>[] => {
    // 追加と入れ替えは、図への編集でだけ行う。
    if (change.type === "add" || change.type === "replace") return [];
    const frame = frames.find(({ id }) => id === change.id);
    if (frame === undefined) return [change];
    if (change.type !== "position" || change.position === undefined) return [];
    return [...toShiftedPositions(model, frame, change.position, items)].map(([id, position]) => ({
      id,
      position,
      type: "position",
    }));
  });
}

function toHintState(dragHint: DragHint | undefined): StateDropHintState | undefined {
  return dragHint?.pointer === undefined
    ? undefined
    : { hint: { kind: "enter", label: dragHint.drop.name }, pointer: dragHint.pointer };
}

function toPointer(event: unknown): TextDiagramPosition | undefined {
  return event instanceof MouseEvent ||
    (typeof TouchEvent !== "undefined" && event instanceof TouchEvent)
    ? toEventPoint(event)
    : undefined;
}
