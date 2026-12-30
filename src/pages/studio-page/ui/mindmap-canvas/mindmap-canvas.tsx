import { Background, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { t } from "../../../../shared/lib/i18n";
import { CanvasControls } from "../diagram-canvas/canvas-controls";
import { canvasViewProps } from "../diagram-canvas/canvas-view-props";
import { MindmapCanvasToolbar } from "./mindmap-canvas-toolbar";
import type { MindmapCanvasNode, MindmapCanvasProps } from "./mindmap-canvas-types";
import { MindmapTopicNode } from "./mindmap-topic-node";
import { useMindmapCanvas } from "./use-mindmap-canvas";

const nodeTypes = { "mindmap-topic": MindmapTopicNode };

/**
 * マインドマップのキャンバス。トピックの場所は、保存される木から毎回決める。
 * ドラッグでは位置でなく、木の中の場所（どのトピックの下か、何番目か）を変える。
 */
export function MindmapCanvas(props: MindmapCanvasProps) {
  const canvas = useMindmapCanvas(props);
  const { canvasNodes, canvasRef, commands, drop } = canvas;

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 図の中のトピックなどで押したキーを、まとめて受け取る。
    <section
      ref={canvasRef}
      aria-label={t("マインドマップキャンバス")}
      className="canvas-panel mindmap-canvas-panel"
      tabIndex={-1}
      onKeyDown={commands.handleKeyDown}
    >
      <ReactFlow<MindmapCanvasNode>
        edges={canvas.edges}
        {...canvasViewProps}
        disableKeyboardA11y
        nodeTypes={nodeTypes}
        nodes={canvas.nodes}
        nodesConnectable={false}
        zoomOnDoubleClick={false}
        onInit={canvas.setInstance}
        onNodeClick={(event, node) => {
          // 複数選びのキーを押しているときは、React Flow の複数選びに任せる。
          if (event.shiftKey || event.metaKey || event.ctrlKey) return;
          commands.selectTopic(node.id);
        }}
        onNodeDrag={(event, _node, nodes) => {
          drop.handleDrag(event, nodes);
        }}
        onNodeDragStop={(event, _node, nodes) => {
          drop.handleDragStop(event, nodes);
        }}
        onNodesChange={canvasNodes.handleNodesChange}
        onPaneClick={props.onClearSelection}
        onSelectionDrag={(event, nodes) => {
          drop.handleDrag(event.nativeEvent, nodes);
        }}
        onSelectionDragStop={(event, nodes) => {
          drop.handleDragStop(event.nativeEvent, nodes);
        }}
        onSelectionEnd={() => canvasRef.current?.focus({ preventScroll: true })}
      >
        <Background />
        <CanvasControls />
      </ReactFlow>
      <MindmapCanvasToolbar
        image={{
          layerRef: canvasRef,
          onBeforeCapture: props.onClearSelection,
          title: props.diagram.title,
        }}
        isBlank={props.diagram.mindmapModel.root === undefined}
        selectedCount={canvasNodes.selectedIds.length}
        onAddChild={commands.addChild}
        onAddSibling={commands.addSibling}
        onDeleteSelection={commands.deleteSelection}
      />
    </section>
  );
}
