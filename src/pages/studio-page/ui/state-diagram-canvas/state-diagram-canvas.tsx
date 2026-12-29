import { t } from "../../../../shared/lib/i18n";
import { Background, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { MouseEvent } from "react";
import type {
  StateCanvasElement,
  StateDiagramCanvasProps,
  StateTransitionEdge,
} from "./state-canvas-types";
import { StateCanvasToolbar } from "./state-canvas-toolbar";
import { StateCompositeToolbar } from "./state-composite-toolbar";
import { StateDropHintView } from "./state-drop-hint";
import { stateEdgeTypes, stateNodeTypes } from "./state-renderers";
import { useStateDiagramCanvas } from "./use-state-diagram-canvas";
import { CanvasControls } from "../diagram-canvas/canvas-controls";
import { canvasViewProps } from "../diagram-canvas/canvas-view-props";

/**
 * 状態遷移図のキャンバス。React Flow で描き、どの状態・遷移があるかは保存される図だけで決める。
 * React Flow からは選択とドラッグ中の位置だけを受け取り、追加・削除はすべて図への編集で行う。
 */
export function StateDiagramCanvas(props: StateDiagramCanvasProps) {
  const {
    addStateAtCenter,
    addTransition,
    autoLayout,
    canvasNodes,
    canvasRef,
    clipboard,
    compositeToolbarActions,
    connection,
    drop,
    edges,
    handleKeyDown,
    handlePaneClick,
    notice,
    selectedComposite,
    selectionActions,
    setInstance,
  } = useStateDiagramCanvas(props);

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 図の中のノードなどで押したキーを、まとめて受け取る。
    <section
      ref={canvasRef}
      aria-label={t("状態遷移図キャンバス")}
      className="canvas-panel state-canvas-panel"
      data-connecting={connection.isConnecting ? "" : undefined}
      onKeyDown={handleKeyDown}
    >
      <ReactFlow<StateCanvasElement, StateTransitionEdge>
        edgeTypes={stateEdgeTypes}
        edges={edges}
        {...canvasViewProps}
        isValidConnection={connection.isValidConnection}
        nodeTypes={stateNodeTypes}
        nodes={canvasNodes.nodes}
        zoomOnDoubleClick={false}
        onConnect={connection.handleConnect}
        onConnectEnd={connection.handleConnectEnd}
        onConnectStart={connection.handleConnectStart}
        {...toStateClickHandlers(props.onSelect)}
        onInit={setInstance}
        onNodeDrag={drop.handleNodeDrag}
        onNodeDragStart={drop.handleNodeDragStart}
        onNodeDragStop={drop.handleNodeDragStop}
        onNodesChange={canvasNodes.handleNodesChange}
        onPaneClick={handlePaneClick}
        onSelectionDrag={drop.handleSelectionDrag}
        onSelectionDragStart={drop.handleSelectionDragStart}
        onSelectionDragStop={drop.handleSelectionDragStop}
        onSelectionEnd={() => canvasRef.current?.focus()}
      >
        {selectedComposite !== undefined && canvasNodes.editingStateId === undefined && (
          <StateCompositeToolbar actions={compositeToolbarActions} composite={selectedComposite} />
        )}
        <Background />
        <CanvasControls />
      </ReactFlow>
      {drop.dropHint !== undefined && <StateDropHintView state={drop.dropHint} />}
      {notice !== undefined && <output className="state-canvas-notice">{notice}</output>}
      <StateCanvasToolbar
        autoLayout={autoLayout}
        clipboard={clipboard}
        compositeMove={selectionActions.compositeMove}
        image={{
          layerRef: canvasRef,
          onBeforeCapture: props.onClearSelection,
          title: props.diagram.title,
        }}
        selectedCount={selectionActions.selectedStateIds.length}
        onAddState={addStateAtCenter}
        onAddTransition={addTransition}
        onGroupSelection={() => void selectionActions.groupSelection()}
      />
    </section>
  );
}

/** 遷移や状態を押したら選ぶ。複数選びのキーを押しているときは、React Flow の複数選びに任せる。 */
function toStateClickHandlers(onSelect: StateDiagramCanvasProps["onSelect"]) {
  return {
    onEdgeClick: (_: MouseEvent, edge: StateTransitionEdge) => {
      onSelect({ id: edge.id, type: "transition" });
    },
    onNodeClick: (event: MouseEvent, node: StateCanvasElement) => {
      if (node.type !== "state-node" || event.shiftKey || event.metaKey || event.ctrlKey) return;
      onSelect({ id: node.id, type: "state" });
    },
  };
}
