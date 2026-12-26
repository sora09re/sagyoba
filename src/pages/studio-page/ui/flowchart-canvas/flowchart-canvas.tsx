import { t } from "../../../../shared/lib/i18n";
import { Background, ConnectionMode, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type {
  FlowchartDiagram,
  FlowchartEdgeBend,
  FlowchartEdgeEndpoint,
  FlowchartPosition,
  SelectedElement,
} from "../../../../entities/flowchart";
import type { NodePositionUpdate } from "../../model/flowchart-editor/use-node-position-draft";
import type {
  FlowCanvasEdge,
  FlowCanvasElement,
  RemoveCanvasElementsInput,
} from "./flow-canvas-types";
import {
  canvasAriaLabels,
  canvasFitOptions,
  canvasMinZoom,
  CanvasControls,
  edgeTypes,
  FlowCanvasEditableContext,
  FlowConnectionLine,
  FlowGroupsOverlay,
  nodeTypes,
} from "./flow-renderers";
import { FlowchartCanvasControls } from "./flowchart-canvas-controls";
import type { PasteCanvasNodes } from "./use-canvas-clipboard";
import type { GroupCanvasActions } from "./use-canvas-groups";
import { useCanvasKeyboardScope, type CanvasKeyboardScope } from "./use-canvas-keyboard-scope";
import { useFlowchartCanvas } from "./use-flowchart-canvas";

const connectionLineStyle = {
  stroke: "#0f766e",
  strokeDasharray: "6 4",
  strokeLinecap: "round",
  strokeWidth: 2.4,
} as const;

const connectionLineContainerStyle = {
  zIndex: 1_100,
} as const;

export type FlowchartCanvasProps = {
  readonly diagram: FlowchartDiagram;
  /**
   * false にすると、ノードを動かすことだけができる。ツールバー、名前と線の編集、線をつなぐ操作、
   * グループの操作の欄、Delete キーでの削除を出さない。省略すると true（sagyoba のアプリ）。
   */
  readonly editable?: boolean;
  /** キー操作に反応する範囲。省略すると "window"（sagyoba のアプリ）。 */
  readonly keyboardScope?: CanvasKeyboardScope;
  readonly groupActions: GroupCanvasActions;
  readonly selectedElement: SelectedElement | undefined;
  readonly selectedGroupId: string | undefined;
  readonly onBeginNodeMove: () => void;
  /** 線を曲げたとき。undefined は自動の形に戻す。省略すると、曲げるつまみを出さない。 */
  readonly onChangeEdgeBend?: (edgeId: string, bend: FlowchartEdgeBend | undefined) => void;
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly onClearSelection: () => void;
  readonly onCommitNodePositions: (updates: readonly NodePositionUpdate[]) => void;
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onCreateNode: (position?: FlowchartPosition) => void;
  readonly onAutoLayout?: () => Promise<FlowchartDiagram | undefined>;
  readonly onPasteNodes?: PasteCanvasNodes;
  readonly onRemoveEdge: (edgeId: string) => void;
  /** Delete キーで、選んだノードと矢印をまとめて削除する。 */
  readonly onRemoveElements: (input: RemoveCanvasElementsInput) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  /** 選んでいるノード（範囲選択を含む）が変わったとき。 */
  readonly onSelectNodes?: (nodeIds: readonly string[]) => void;
};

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
          ariaLabelConfig={canvasAriaLabels}
          connectionMode={ConnectionMode.Loose}
          connectionLineContainerStyle={connectionLineContainerStyle}
          connectionLineComponent={FlowConnectionLine}
          connectionLineStyle={connectionLineStyle}
          fitView
          fitViewOptions={canvasFitOptions}
          minZoom={canvasMinZoom}
          // 削除は Delete キーの処理で図から行う。React Flow が自分の一覧だけから消すと、図とずれる。
          // React Flow は null で削除キーを無効にする。
          // oxlint-disable-next-line unicorn/no-null
          deleteKeyCode={null}
          multiSelectionKeyCode={["Shift", "Meta", "Control"]}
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
          onInit={canvas.setReactFlowInstance}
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
