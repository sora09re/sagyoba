import { useRef } from "react";
import { removeErDiagramElements } from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { useTransientNodes } from "../diagram-canvas/use-transient-nodes";
import { useCanvasKeyboardScope } from "../flowchart-canvas/use-canvas-keyboard-scope";
import { toErCanvasNodes, toErRelationshipEdges } from "./er-canvas-elements";
import type { ErDiagramCanvasProps } from "./er-canvas-types";
import { toErDiagramActions } from "./er-diagram-actions";
import { useErCanvasCommands } from "./use-er-canvas-commands";

export function useErDiagramCanvas(props: ErDiagramCanvasProps) {
  const { diagram, onEdit, selection } = props;
  const model = diagram.erModel;
  const canvasRef = useRef<HTMLElement>(null);
  const keyboard = useCanvasKeyboardScope("window");
  const commands = useErCanvasCommands(props, canvasRef);
  const canvasNodes = useTransientNodes({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: toErCanvasNodes({ actions: toErDiagramActions(onEdit), model, selection }),
    selection,
  });
  const selectRelationship = (id: string) => {
    props.onSelect({ id, type: "relationship" });
  };

  useDeleteSelectionShortcut({
    enabled: keyboard.isActive,
    onDeleteSelection: () => {
      const entityIds = canvasNodes.selectedIds;
      const relationshipIds = selection?.type === "relationship" ? [selection.id] : [];
      if (entityIds.length === 0 && relationshipIds.length === 0) return;
      props.onClearSelection();
      void onEdit((current) => removeErDiagramElements(current, { entityIds, relationshipIds }));
    },
  });

  return {
    ...commands,
    canvasNodes,
    canvasRef,
    edges: toErRelationshipEdges({ model, onSelect: selectRelationship, selection }),
    keyboard,
    selectRelationship,
  };
}
