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
} from "./class-canvas-types";
import { toClassDiagramActions } from "./class-diagram-actions";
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
  const canvasNodes = useTransientNodes<ClassItemNode>({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: [...toClassCanvasNodes(nodesInput), ...toClassNoteNodes({ ...nodesInput, editing })],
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

  useDeleteSelectionShortcut({
    enabled: editable && keyboard.isActive,
    onDeleteSelection: () => {
      // クラスと付箋の ID は重ならないので、選んだものをどちらにも渡す。
      const selectedIds = canvasNodes.selectedIds;
      const namespaceId = props.selection?.type === "namespace" ? props.selection.id : undefined;
      const relationIds = props.selection?.type === "relation" ? [props.selection.id] : [];
      if ([...selectedIds, ...relationIds, namespaceId ?? []].flat().length === 0) return;
      props.onClearSelection();
      void onEdit((current) =>
        removeClassDiagramElements(removeClassDiagramNamespace(current, namespaceId ?? ""), {
          classIds: selectedIds,
          noteIds: selectedIds,
          relationIds,
        }),
      );
    },
  });

  const edges: ClassCanvasEdge[] = [
    ...toClassRelationEdges({ model, onSelect: selectRelation, selection: props.selection }),
    ...toClassNoteLinkEdges(model),
  ];

  return {
    ...commands,
    ...drag.toHandlers(frames, items),
    canvasRef,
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
