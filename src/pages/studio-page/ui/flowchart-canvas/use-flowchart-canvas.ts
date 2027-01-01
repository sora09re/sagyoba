import type { FlowchartDiagram } from "../../../../entities/flowchart";
import type { FlowchartCanvasProps } from "./flowchart-canvas-props";
import { toPlacedCanvasEdges } from "./flow-edge-label-placement";
import { useCanvasActions } from "./use-canvas-actions";
import { useCanvasNodes } from "./use-canvas-nodes";
import { useCanvasClipboard } from "./use-canvas-clipboard";
import { useCanvasDeleteShortcut } from "./use-canvas-delete-shortcut";
import { useAutoLayout } from "../diagram-canvas/use-auto-layout";
import { useCanvasKeyDown } from "../diagram-canvas/use-canvas-keydown";
import { useCanvasGroups } from "./use-canvas-groups";
import { useGroupDrop } from "./use-group-drop";

type UseFlowchartCanvasInput = FlowchartCanvasProps & {
  /** Delete キーで消してよいか（編集できて、キーに反応する範囲にあるとき）。 */
  readonly canDelete: boolean;
  readonly diagram: FlowchartDiagram;
};

export function useFlowchartCanvas({
  canDelete,
  diagram,
  groupActions,
  onBeginNodeMove,
  onChangeEdgeBend,
  onChangeEdgeLabel,
  onChangeNodeLabel,
  onClearSelection,
  onCommitNodePositions,
  onConnectElements,
  onCreateNode,
  onPasteNodes,
  onAutoLayout,
  onRemoveEdge,
  onRemoveElements,
  onSelectElement,
  selectedElement,
  selectedGroupId,
}: UseFlowchartCanvasInput) {
  const groupDrop = useGroupDrop({ diagram, onBeginNodeMove, onCommitNodePositions });
  const nodeState = useCanvasNodes({
    diagram,
    groupLayoutDiagram: groupDrop.groupPreviewDiagram,
    onChangeNodeLabel,
    onClearSelection,
    selectedElement,
    onSelectElement,
  });
  const { canvasNodes, clearEditingNode, clearElementSelection, selectNodes } = nodeState;
  const actions = useCanvasActions({
    clearEditingNode,
    onClearSelection,
    onConnectElements,
    onCreateNode,
    onSelectElement,
    selectedElement,
  });
  const { fitView } = actions;
  const groups = useCanvasGroups({
    ...groupActions,
    canvasNodes,
    clearElementSelection,
    diagram,
    selectedElement,
    selectedGroupId,
  });
  const autoLayout = useAutoLayout(onAutoLayout, fitView);
  const clipboardInput = { canvasNodes, diagram, onPasteNodes, selectNodes };
  const clipboard = useCanvasClipboard(clipboardInput);
  const edgeInput = {
    diagram,
    onChangeEdgeBend,
    onChangeEdgeLabel,
    onRemoveEdge,
    selectedElement,
  };
  const canvasEdges = toPlacedCanvasEdges(edgeInput, canvasNodes);
  const deleteInput = { canvasNodes, enabled: canDelete, onRemoveElements, selectedElement };
  const deletion = useCanvasDeleteShortcut(deleteInput);
  useCanvasKeyDown(actions.canvasRef, (event) => {
    clipboard.pressKey(event);
    groups.pressKey(event);
  });

  return {
    ...actions,
    ...deletion,
    ...nodeState,
    canvasEdges,
    clipboard,
    autoLayout,
    /** グループの選択と、ノード・線の選択をまとめて外す。画像にする前に使う。 */
    clearSelection: withClearedGroup(groups.clearGroupSelection, onClearSelection),
    groupDrop: withDragClearingGroup(groupDrop, groups.clearGroupSelection),
    groups,
    handleEdgeClick: withClearedGroup(groups.clearGroupSelection, actions.handleEdgeClick),
    handleNodeClick: withClearedGroup(groups.clearGroupSelection, actions.handleNodeClick),
    handlePaneClick: withClearedGroup(groups.clearGroupSelection, actions.handlePaneClick),
  };
}

/** ノードや矢印を操作したり、キャンバスの空き場所をクリックしたら、グループの選択を外す。 */
function withClearedGroup<Args extends readonly unknown[]>(
  clearGroupSelection: () => void,
  handler: (...args: Args) => void,
) {
  return (...args: Args) => {
    clearGroupSelection();
    handler(...args);
  };
}

function withDragClearingGroup(
  groupDrop: ReturnType<typeof useGroupDrop>,
  clearGroupSelection: () => void,
) {
  return {
    ...groupDrop,
    handleGroupNodeDragStart: withClearedGroup(
      clearGroupSelection,
      groupDrop.handleGroupNodeDragStart,
    ),
    handleSelectionDragStart: withClearedGroup(
      clearGroupSelection,
      groupDrop.handleSelectionDragStart,
    ),
  };
}
