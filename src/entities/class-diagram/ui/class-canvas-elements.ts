import { t } from "../../../shared/lib/i18n";
import { byOrder } from "../../../shared/lib/ordered-items";
import { toClassNoteLinkId, toClassNotePosition } from "../model/class-diagram-notes";
import { toClassPosition } from "../model/class-diagram-geometry";
import type { ClassDiagramModel } from "../model/types";
import { toParallelEdgeOffsets } from "../../../shared/ui/canvas";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";
import type {
  ClassBoxNode,
  ClassCanvasEditing,
  ClassCanvasSelection,
  ClassNoteLinkEdge,
  ClassNoteNode,
  ClassRelationEdge,
  ClassRelationEditing,
} from "./class-canvas-types";

/** 関係の線は、クラスの箱より奥に描く。 */
const relationZIndex = 0;
const classZIndex = 10;
/** 付箋は、クラスの箱に重ねて貼れるように、箱より手前に描く。 */
const noteZIndex = 20;

type ClassCanvasNodesInput = {
  readonly actions: ClassDiagramCanvasActions;
  readonly editable: boolean;
  readonly model: ClassDiagramModel;
  readonly selection: ClassCanvasSelection;
};

/**
 * 保存される図から、キャンバスに出すクラスの箱を作る。どのクラスがあるかは、この図だけで決める。
 * 箱の大きさは中身で決まるため、React Flow に測らせる。
 */
export function toClassCanvasNodes(input: ClassCanvasNodesInput): ClassBoxNode[] {
  return input.model.classes.toSorted(byOrder).map((classItem) => {
    const selected = input.selection?.type === "class" && input.selection.id === classItem.id;
    return {
      ariaLabel: t("{0} クラス", classItem.name),
      data: {
        actions: input.actions,
        classItem,
        editable: input.editable,
        isEditing: input.editable && selected,
      },
      id: classItem.id,
      position: toClassPosition(classItem),
      selected,
      type: "class-node",
      zIndex: classZIndex,
    };
  });
}

/** 保存される図から、キャンバスに出す付箋を作る。 */
export function toClassNoteNodes({
  editing,
  onRemove,
  ...input
}: ClassCanvasNodesInput & {
  readonly editing: ClassCanvasEditing;
  readonly onRemove: (noteId: string) => void;
}): ClassNoteNode[] {
  return (input.model.notes ?? []).map((note) => ({
    ariaLabel: t("付箋 {0}", note.text),
    data: {
      actions: input.actions,
      editable: input.editable,
      isEditing: input.editable && editing.id === note.id,
      note,
      onChangeEditing: editing.onChange,
      onRemove,
    },
    id: note.id,
    position: toClassNotePosition(note),
    selected: input.selection?.type === "note" && input.selection.id === note.id,
    type: "class-note",
    zIndex: noteZIndex,
  }));
}

/** 付箋から付け先のクラスへの点線を作る。 */
export function toClassNoteLinkEdges(model: ClassDiagramModel): ClassNoteLinkEdge[] {
  const classIds = new Set(model.classes.map((classItem) => classItem.id));
  return (model.notes ?? []).flatMap(({ classId, id }) =>
    classId === undefined || !classIds.has(classId)
      ? []
      : [
          {
            data: { noteId: id },
            id: toClassNoteLinkId(id),
            source: classId,
            target: id,
            type: "class-note-link",
            zIndex: relationZIndex,
          },
        ],
  );
}

/** 保存される図の関係から、キャンバスに出す線を作る。道筋は線の部品が箱の位置から決める。 */
export function toClassRelationEdges({
  editing,
  model,
  onSelect,
  selection,
}: {
  readonly editing: ClassRelationEditing | undefined;
  readonly model: ClassDiagramModel;
  readonly onSelect: (relationId: string) => void;
  readonly selection: ClassCanvasSelection;
}): ClassRelationEdge[] {
  const classIds = new Set(model.classes.map((classItem) => classItem.id));
  const relations = model.relations
    .toSorted(byOrder)
    .filter((relation) => classIds.has(relation.fromClassId) && classIds.has(relation.toClassId));
  const offsets = toParallelEdgeOffsets(
    relations.map((relation) => ({
      id: relation.id,
      source: relation.fromClassId,
      target: relation.toClassId,
    })),
  );
  return relations.map((relation) => {
    const selected = selection?.type === "relation" && selection.id === relation.id;
    return {
      data: { editing, onSelect, parallelOffset: offsets.get(relation.id) ?? 0, relation },
      id: relation.id,
      selected,
      source: relation.fromClassId,
      target: relation.toClassId,
      type: "class-relation",
      zIndex: selected ? relationZIndex + 1 : relationZIndex,
    };
  });
}
