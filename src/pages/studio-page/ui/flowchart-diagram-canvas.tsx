import { t } from "../../../shared/lib/i18n";
import type { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import type { toSelectedElementActions } from "../model/flowchart-editor/selected-element-actions";
import type { PaneSelection } from "../model/studio-tools/use-pane-selection";
import { EmptyMessage } from "../../../shared/ui/app-character";
import { FlowChangeHighlightContext } from "./flowchart-canvas/flow-change-highlight-context";
import { FlowchartCanvas } from "./flowchart-canvas/flowchart-canvas";

export type FlowchartDiagramCanvasProps = {
  readonly filesState: ReturnType<typeof useStudioFiles>;
  readonly selected: PaneSelection;
  readonly selection: ReturnType<typeof toSelectedElementActions>;
};

/** フローチャートのキャンバスを、編集と選択につなぐ。何も開いていなければ、そのことを伝える。 */
export function FlowchartDiagramCanvas({
  filesState,
  selected,
  selection,
}: FlowchartDiagramCanvasProps) {
  const diagram = filesState.selectedStudioFile;
  if (diagram?.type !== "flowchart") {
    return (
      <section className="canvas-empty" aria-label={t("フローチャートキャンバス")}>
        <EmptyMessage mood="asleep" size={96}>
          {t("ファイルを作成または選択してください。")}
        </EmptyMessage>
      </section>
    );
  }
  return (
    <FlowChangeHighlightContext value={filesState.fileSync.highlight}>
      <FlowchartCanvas
        diagram={diagram}
        groupActions={{
          onChangeGroupLabel: (groupId, label) => void filesState.updateGroupLabel(groupId, label),
          onGroupNodes: filesState.groupNodes,
          onMoveNodesToGroup: (nodeIds, groupId) =>
            void filesState.moveNodesToGroup(nodeIds, groupId),
          onRemoveNodesFromGroup: (nodeIds) => void filesState.removeNodesFromGroup(nodeIds),
          onSelectGroup: selected.selectGroup,
        }}
        selectedElement={selection.selectedElement}
        selectedGroupId={selected.selectedGroupId}
        onBeginNodeMove={filesState.beginNodeMove}
        onChangeEdgeBend={(edgeId, bend) => void filesState.updateEdgeBend(edgeId, bend)}
        onChangeEdgeLabel={(edgeId, label) => void filesState.updateEdgeLabel(edgeId, label)}
        onChangeNodeLabel={(nodeId, label) => void filesState.updateNodeLabel(nodeId, label)}
        onClearSelection={selection.clearSelection}
        onCommitNodePositions={(updates) => void filesState.commitNodePositions(updates)}
        onConnectElements={selection.connectElementsAndSelectEdge}
        onCreateNode={selection.createNodeAndSelect}
        onAutoLayout={filesState.autoLayout}
        onPasteNodes={filesState.pasteNodes}
        onRemoveEdge={selection.removeEdgeAndClearSelection}
        onRemoveElements={selection.removeElementsAndClearSelection}
        onSelectElement={selection.setSelectedElement}
        onSelectNodes={selected.selectNodes}
      />
    </FlowChangeHighlightContext>
  );
}
