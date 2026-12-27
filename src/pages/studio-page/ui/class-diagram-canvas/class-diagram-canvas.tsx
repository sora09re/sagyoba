import { t } from "../../../../shared/lib/i18n";
import { Background, ConnectionMode, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { MouseEvent } from "react";
import type { ClassDiagramSelection } from "../../model/studio-tools/element-selection";
import { ClassCanvasToolbar } from "./class-canvas-toolbar";
import type {
  ClassCanvasEdge,
  ClassCanvasNode,
  ClassDiagramCanvasProps,
} from "./class-canvas-types";
import { classEdgeTypes, classNodeTypes } from "./class-renderers";
import { useClassDiagramCanvas } from "./use-class-diagram-canvas";
import { StateDropHintView } from "../state-diagram-canvas/state-drop-hint";
import { CanvasControls } from "../common/canvas-controls";
import { canvasViewProps } from "../common/canvas-view-props";

const connectionLineStyle = {
  stroke: "#0f766e",
  strokeDasharray: "6 4",
  strokeLinecap: "round",
  strokeWidth: 2.4,
} as const;

const connectionLineContainerStyle = { zIndex: 1_100 } as const;

/**
 * クラス図のキャンバス。React Flow で描き、どのクラス・関係があるかは保存される図だけで決める。
 * React Flow からは選択とドラッグ中の位置、箱の大きさだけを受け取り、追加・削除・移動は図への編集で行う。
 */
export function ClassDiagramCanvas(props: ClassDiagramCanvasProps) {
  const canvas = useClassDiagramCanvas(props);
  const { canvasRef, editable, keyboard } = canvas;

  return (
    <section
      ref={canvasRef}
      aria-label={t("クラス図キャンバス")}
      className="canvas-panel class-canvas-panel"
      {...keyboard.sectionProps}
    >
      <ReactFlow<ClassCanvasNode, ClassCanvasEdge>
        connectionLineContainerStyle={connectionLineContainerStyle}
        connectionLineStyle={connectionLineStyle}
        connectionMode={ConnectionMode.Loose}
        // 削除は Delete キーの処理で図から行う。React Flow が自分の一覧だけから消すと、図とずれる。
        // React Flow は null で削除キーを無効にする。
        // oxlint-disable-next-line unicorn/no-null
        deleteKeyCode={null}
        edgeTypes={classEdgeTypes}
        edges={canvas.edges}
        {...canvasViewProps}
        multiSelectionKeyCode={["Shift", "Meta", "Control"]}
        nodeTypes={classNodeTypes}
        nodes={canvas.nodes}
        nodesConnectable={editable}
        zoomOnDoubleClick={false}
        {...keyboard.reactFlowKeyCodes}
        onConnect={canvas.handleConnect}
        onConnectEnd={canvas.handleConnectEnd}
        onEdgeClick={(_: MouseEvent, edge: ClassCanvasEdge) => {
          props.onSelect(toEdgeSelection(edge));
        }}
        onInit={canvas.setInstance}
        onNodeClick={(event: MouseEvent, node: ClassCanvasNode) => {
          // 複数選びのキーを押しているときは、React Flow の複数選びに任せる。
          if (event.shiftKey || event.metaKey || event.ctrlKey) return;
          props.onSelect({ id: node.id, type: selectionTypes[node.type] });
        }}
        onNodeDrag={canvas.handleNodeDrag}
        onNodeDragStop={canvas.handleNodeDragStop}
        onNodesChange={canvas.handleNodesChange}
        onPaneClick={canvas.handlePaneClick}
        onSelectionDrag={(event, nodes) => {
          canvas.handleNodeDrag(event, nodes[0], nodes);
        }}
        onSelectionDragStop={(event, nodes) => {
          canvas.handleNodeDragStop(event, nodes[0], nodes);
        }}
        onSelectionEnd={() => canvasRef.current?.focus()}
      >
        <Background />
        <CanvasControls />
      </ReactFlow>
      {editable && (
        <ClassCanvasToolbar
          autoLayout={canvas.autoLayout}
          image={{
            layerRef: canvasRef,
            onBeforeCapture: props.onClearSelection,
            title: props.diagram.title,
          }}
          selectedCount={canvas.selectedCount}
          onAddClass={canvas.addClassAtCenter}
          onAddNote={canvas.addNote}
          onAddRelation={canvas.addRelation}
          onDeleteSelection={canvas.deleteSelection}
          onWrap={canvas.wrapSelection}
        />
      )}
      {canvas.dropHint !== undefined && <StateDropHintView state={canvas.dropHint} />}
    </section>
  );
}

const selectionTypes = {
  "class-namespace": "namespace",
  "class-node": "class",
  "class-note": "note",
} as const satisfies Record<ClassCanvasNode["type"], ClassDiagramSelection["type"]>;

/** 付箋の点線を押したら、付箋を選ぶ。 */
function toEdgeSelection(edge: ClassCanvasEdge): ClassDiagramSelection {
  return edge.type === "class-note-link" && edge.data !== undefined
    ? { id: edge.data.noteId, type: "note" }
    : { id: edge.id, type: "relation" };
}
