import type { NodeChange } from "@xyflow/react";
import { useRef, useState } from "react";
import {
  removeClassDiagramElements,
  removeClassDiagramNamespace,
  type ClassDiagramModel,
} from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { useCanvasKeyboardScope } from "../flowchart-canvas/use-canvas-keyboard-scope";
import {
  toClassCanvasNodes,
  toClassNoteLinkEdges,
  toClassNoteNodes,
  toClassRelationEdges,
} from "./class-canvas-elements";
import type {
  ClassCanvasEdge,
  ClassCanvasNode,
  ClassDiagramCanvasProps,
  ClassItemNode,
  ClassRelationEditing,
} from "./class-canvas-types";
import { toClassDiagramActions, type ClassDiagramCanvasActions } from "./class-diagram-actions";
import { toItemChanges, useClassNamespaceDrag } from "./use-class-namespace-drag";
import { useClassCanvasCommands } from "./use-class-canvas-commands";
import { useTransientNodes } from "../common/use-transient-nodes";

const emptyModel: ClassDiagramModel = { classes: [], relations: [] };

export function useClassDiagramCanvas(props: ClassDiagramCanvasProps) {
  const { diagram, onEdit } = props;
  const editable = props.editable !== false;
  const model = diagram.classModel ?? emptyModel;
  const canvasRef = useRef<HTMLElement>(null);
  const keyboard = useCanvasKeyboardScope(props.keyboardScope ?? "window");
  const [editingId, setEditingId] = useState<string>();
  const commands = useClassCanvasCommands(props, canvasRef, setEditingId);
  const drag = useClassNamespaceDrag({ editable, model, onEdit });
  const editing = { id: editingId, onChange: setEditingId };
  const nodesInput = {
    actions: toClassDiagramActions(onEdit),
    editable,
    model,
    selection: props.selection,
  };
  const removeNote = (noteId: string) => {
    setEditingId(undefined);
    props.onClearSelection();
    nodesInput.actions.onRemoveNote(noteId);
  };
  const canvasNodes = useTransientNodes<ClassItemNode>({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: [
      ...toClassCanvasNodes(nodesInput),
      ...toClassNoteNodes({ ...nodesInput, editing, onRemove: removeNote }),
    ],
    selection: props.selection,
  });
  const items = canvasNodes.nodes;
  const frames = drag.toFrames({ ...nodesInput, editing, items });
  const selectedClassIds = canvasNodes.selectedIds.filter((id) =>
    model.classes.some((classItem) => classItem.id === id),
  );
  const selectRelation = (relationId: string) => {
    props.onSelect({ id: relationId, type: "relation" });
  };

  const deleteSelection = useClassDeletion(
    props,
    canvasNodes.selectedIds,
    editable && keyboard.isActive,
  );

  const edges: ClassCanvasEdge[] = [
    ...toClassRelationEdges({
      editing: editable ? toRelationEditing(props, nodesInput.actions) : undefined,
      model,
      onSelect: selectRelation,
      selection: props.selection,
    }),
    ...toClassNoteLinkEdges(model),
  ];

  return {
    ...commands,
    ...drag.toHandlers(frames, items),
    canvasRef,
    deleteSelection,
    edges,
    dropHint: drag.hint,
    editable,
    handleNodesChange: (changes: readonly NodeChange<ClassCanvasNode>[]) => {
      canvasNodes.handleNodesChange(toItemChanges(model, frames, items, changes));
    },
    keyboard,
    nodes: [...frames, ...items] satisfies ClassCanvasNode[],
    selectedCount: canvasNodes.selectedIds.length,
    wrapSelection:
      selectedClassIds.length === 0
        ? undefined
        : () => {
            commands.wrapClasses(selectedClassIds);
          },
  };
}

/** 線の上の欄から、関係の名前を変える操作と、関係を消す操作。 */
function toRelationEditing(
  props: ClassDiagramCanvasProps,
  actions: ClassDiagramCanvasActions,
): ClassRelationEditing {
  return {
    onChangeLabel: (relationId, label) => {
      actions.onChangeRelation(relationId, { label: label.trim() === "" ? undefined : label });
    },
    onRemove: (relationId) => {
      props.onClearSelection();
      actions.onRemoveRelation(relationId);
    },
  };
}

/**
 * 選んだクラス・付箋・関係・枠を、1回の編集（元に戻す1回分）でまとめて消す。
 * Delete キーで消し、ボタンからも使えるように操作を返す。何も選んでいなければ undefined。
 */
function useClassDeletion(
  { onClearSelection, onEdit, selection }: ClassDiagramCanvasProps,
  selectedIds: readonly string[],
  enabled: boolean,
) {
  const namespaceId = selection?.type === "namespace" ? selection.id : undefined;
  const relationIds = selection?.type === "relation" ? [selection.id] : [];
  const hasSelection =
    selectedIds.length > 0 || relationIds.length > 0 || namespaceId !== undefined;
  const deleteSelection = () => {
    if (!hasSelection) return;
    onClearSelection();
    // クラスと付箋の ID は重ならないので、選んだものをどちらにも渡す。
    void onEdit((current) =>
      removeClassDiagramElements(removeClassDiagramNamespace(current, namespaceId ?? ""), {
        classIds: selectedIds,
        noteIds: selectedIds,
        relationIds,
      }),
    );
  };
  useDeleteSelectionShortcut({ enabled, onDeleteSelection: deleteSelection });
  return hasSelection ? deleteSelection : undefined;
}
