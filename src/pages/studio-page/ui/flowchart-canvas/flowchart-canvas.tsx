import { t } from "../../../../shared/lib/i18n";
import { Background, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { FlowCanvasEdge, FlowCanvasElement } from "./flow-canvas-types";
import {
  canvasViewProps,
  CanvasControls,
  InstanceHandoffBeforePaint,
  edgeTypes,
  FlowCanvasEditableContext,
  FlowConnectionLine,
  FlowGroupsOverlay,
  nodeTypes,
} from "./flow-renderers";
import { FlowchartCanvasControls } from "./flowchart-canvas-controls";
import type { FlowchartCanvasProps } from "./flowchart-canvas-props";
import { useCanvasKeyboardScope } from "./use-canvas-keyboard-scope";
import { useFlowchartCanvas } from "./use-flowchart-canvas";

export type { FlowchartCanvasProps } from "./flowchart-canvas-props";

export function FlowchartCanvas(props: FlowchartCanvasProps) {
  const { diagram, editable = true, onSelectNodes, selectedElement } = props;
  const keyboard = useCanvasKeyboardScope(props.keyboardScope ?? "window");
  const canvas = useFlowchartCanvas({ ...props, canDelete: editable && keyboard.isActive });
  const { canvasNodes, canvasEdges, canvasRef, groupDrop, groups } = canvas;

  return (
    <FlowCanvasEditableContext value={editable}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 図の中のノードなどで押したキーを、まとめて受け取る。 */}
      <section
        ref={canvasRef}
        className="canvas-panel"
        aria-label={t("フローチャートキャンバス")}
        onKeyDown={canvas.handleKeyDown}
        {...keyboard.sectionProps}
      >
        <ReactFlow<FlowCanvasElement, FlowCanvasEdge>
          {...canvasViewProps}
          connectionLineComponent={FlowConnectionLine}
          nodesConnectable={editable}
          {...keyboard.reactFlowKeyCodes}
          key={diagram.id}
          edgeTypes={edgeTypes}
          edges={canvasEdges}
          nodeTypes={nodeTypes}
          nodes={canvasNodes}
          onConnect={canvas.handleConnect}
          onConnectEnd={canvas.handleConnectEnd}
          onEdgeClick={canvas.handleEdgeClick}
          onNodeClick={canvas.handleNodeClick}
          onNodeDrag={groupDrop.handleGroupNodeDrag}
          onNodeDragStart={groupDrop.handleGroupNodeDragStart}
          onNodeDragStop={groupDrop.handleGroupNodeDragStop}
          onSelectionDrag={groupDrop.handleSelectionDrag}
          onSelectionDragStart={groupDrop.handleSelectionDragStart}
          onSelectionDragStop={groupDrop.handleSelectionDragStop}
          onSelectionStart={groups.clearGroupSelection}
          onNodesChange={canvas.handleNodesChange}
          onPaneClick={canvas.handlePaneClick}
          onSelectionChange={({ nodes }) => {
            onSelectNodes?.(nodes.filter(({ type }) => type === "flow-node").map(({ id }) => id));
          }}
          onSelectionEnd={() => canvasRef.current?.focus()}
        >
          <FlowGroupsOverlay
            diagram={groupDrop.groupPreviewDiagram}
            dropTargetGroupId={editable ? groupDrop.dropTargetGroupId : undefined}
            editable={editable}
            editingGroupId={groups.editingGroupId}
            groupActions={groups.groupOverlayActions}
            selectedGroupId={groups.selectedGroupId}
          />
          <InstanceHandoffBeforePaint onReady={canvas.setReactFlowInstance} />
          <Background />
          <CanvasControls />
        </ReactFlow>
        {editable && (
          <FlowchartCanvasControls
            canvas={canvas}
            diagram={diagram}
            selectedElement={selectedElement}
          />
        )}
      </section>
    </FlowCanvasEditableContext>
  );
}
