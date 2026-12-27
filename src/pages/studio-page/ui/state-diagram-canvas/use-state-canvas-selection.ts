import type { StateDiagramModel } from "../../../../entities/state-diagram";
import type { StateDiagramCanvasProps } from "./state-canvas-types";
import type { useStateCanvasNodes } from "./use-state-canvas-nodes";
import { useStateClipboard } from "./use-state-clipboard";
import { useStateSelectionActions } from "./use-state-selection-actions";
import { useStateShortcuts } from "./use-state-shortcuts";

/** 選んだ状態に対する操作（複合状態にする・移す・削除・コピー・貼り付け）と、そのキー操作。 */
export function useStateCanvasSelection({
  canvasNodes,
  model,
  props,
  showNotice,
}: {
  readonly canvasNodes: ReturnType<typeof useStateCanvasNodes>;
  readonly model: StateDiagramModel;
  readonly props: StateDiagramCanvasProps;
  readonly showNotice: (message: string) => void;
}) {
  const onSelect: Parameters<typeof useStateClipboard>[0]["onSelect"] = (selection) => {
    if (selection === undefined) props.onClearSelection();
    else props.onSelect(selection);
  };
  const selectionActions = useStateSelectionActions({
    model,
    onClearSelection: props.onClearSelection,
    onEdit: props.onEdit,
    onSelect,
    selectStates: canvasNodes.selectNodes,
    selectedStateIds: canvasNodes.selectedIds,
    selection: props.selection,
    setEditingStateId: canvasNodes.setEditingStateId,
    showNotice,
  });
  const clipboard = useStateClipboard({
    diagram: props.diagram,
    onEdit: props.onEdit,
    onSelect,
    selectStates: canvasNodes.selectNodes,
    selectedStateIds: selectionActions.selectedStateIds,
  });

  const handleKeyDown = useStateShortcuts({
    canCopy: selectionActions.selectedStateIds.length > 0,
    canGroup: selectionActions.selectedStateIds.length > 0,
    canPaste: clipboard.canPaste,
    copy: clipboard.copy,
    deleteSelection: selectionActions.deleteSelection,
    group: selectionActions.groupSelection,
    paste: clipboard.paste,
  });

  return { clipboard, handleKeyDown, selectionActions };
}
