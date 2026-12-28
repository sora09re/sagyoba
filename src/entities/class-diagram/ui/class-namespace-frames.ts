import { toClassNamespaceBounds } from "../model/class-diagram-namespaces";
import { toClassNodeSize } from "../model/class-diagram-geometry";
import type { ClassDiagramModel } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";
import type {
  ClassBoxNode,
  ClassCanvasEditing,
  ClassCanvasNode,
  ClassCanvasSelection,
  ClassItemNode,
  ClassNamespaceNode,
} from "./class-canvas-types";

/** 枠は、線とクラスの箱より奥に描く。 */
const namespaceZIndex = -1;

export type ClassNamespaceNodesInput = {
  readonly actions: ClassDiagramCanvasActions;
  readonly dropTargetId: string | undefined;
  readonly editable: boolean;
  readonly editing: ClassCanvasEditing;
  /** キャンバスに出ているクラスと付箋。ドラッグ中は、動かしている位置になっている。 */
  readonly items: readonly ClassItemNode[];
  readonly model: ClassDiagramModel;
  readonly selection: ClassCanvasSelection;
};

/** 中のクラスを囲む大きさで、枠を作る。名前の部分だけをつかんで動かせる。 */
export function toClassNamespaceNodes(input: ClassNamespaceNodesInput): ClassNamespaceNode[] {
  const boxes = input.items.filter((item) => item.type === "class-node");
  return (input.model.namespaces ?? []).flatMap((namespace) => {
    const members = boxes.filter(({ data }) => data.classItem.namespaceId === namespace.id);
    if (members.length === 0) return [];
    const { height, width, x, y } = toClassNamespaceBounds(members.map((node) => toRect(node)));
    const { id } = namespace;
    return [
      {
        data: {
          actions: input.actions,
          editable: input.editable,
          isDropTarget: input.dropTargetId === id,
          isEditing: input.editable && input.editing.id === id,
          isSelected: input.selection?.type === "namespace" && input.selection.id === id,
          namespace,
          onChangeEditing: input.editing.onChange,
        },
        dragHandle: ".class-namespace-label",
        height,
        id,
        measured: { height, width },
        position: { x, y },
        selectable: false,
        type: "class-namespace",
        width,
        zIndex: namespaceZIndex,
      },
    ];
  });
}

function toRect(node: ClassBoxNode) {
  const estimated = toClassNodeSize(node.data.classItem);
  return {
    height: node.measured?.height ?? estimated.height,
    width: node.measured?.width ?? estimated.width,
    ...node.position,
  };
}

/** 枠と一緒に動くもの。中のクラスと、そのクラスに付けた付箋。 */
function toNamespaceItemIds(model: ClassDiagramModel, namespaceId: string): string[] {
  const classIds = model.classes
    .filter((classItem) => classItem.namespaceId === namespaceId)
    .map(({ id }) => id);
  const members = new Set(classIds);
  const noteIds = (model.notes ?? [])
    .filter(({ classId }) => classId !== undefined && members.has(classId))
    .map(({ id }) => id);
  return [...classIds, ...noteIds];
}

/** 枠を動かした分だけ、一緒に動くものを動かした位置。 */
export function toShiftedPositions(
  model: ClassDiagramModel,
  frame: ClassNamespaceNode,
  to: TextDiagramPosition,
  items: readonly ClassItemNode[],
): ReadonlyMap<string, TextDiagramPosition> {
  const ids = new Set(toNamespaceItemIds(model, frame.id));
  const dx = to.x - frame.position.x;
  const dy = to.y - frame.position.y;
  return new Map(
    items
      .filter(({ id }) => ids.has(id))
      .map(({ id, position }) => [id, { x: position.x + dx, y: position.y + dy }]),
  );
}

export type ClassNamespaceDrop = {
  readonly classIds: readonly string[];
  readonly namespaceId: string;
  readonly name: string;
};

/**
 * ドラッグしたクラスを離すと入る枠。フローチャートのグループと同じく、どの枠にも入っていないクラスだけが入る。
 * 枠の中のクラスを外へ動かしても外れず、枠が広がる。外すのは、クラスの欄で行う。
 */
export function toNamespaceDrop(
  frames: readonly ClassNamespaceNode[],
  dragged: ClassCanvasNode | undefined,
  nodes: readonly ClassCanvasNode[],
): ClassNamespaceDrop | undefined {
  if (dragged?.type !== "class-node" || isFramed(dragged)) return undefined;
  const { height, width, x, y } = toRect(dragged);
  const center = { x: x + width / 2, y: y + height / 2 };
  const target = frames.find(
    ({ height: frameHeight = 0, position, width: frameWidth = 0 }) =>
      center.x >= position.x &&
      center.x <= position.x + frameWidth &&
      center.y >= position.y &&
      center.y <= position.y + frameHeight,
  );
  if (target === undefined) return undefined;
  const classIds = [dragged, ...nodes].flatMap((node) =>
    node.type === "class-node" && !isFramed(node) ? [node.id] : [],
  );
  return { classIds, name: target.data.namespace.name, namespaceId: target.id };
}

function isFramed({ data }: ClassBoxNode): boolean {
  return data.classItem.namespaceId !== undefined;
}
