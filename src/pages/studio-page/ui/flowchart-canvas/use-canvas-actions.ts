import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useRef, useState, type MouseEvent, type RefObject } from "react";
import type {
  FlowchartEdgeEndpoint,
  FlowchartPosition,
  SelectedElement,
} from "../../../../entities/flowchart";
import type { FlowCanvasElement } from "./flow-canvas-types";
import type { FlowCanvasEdge } from "./flow-edge";
import { toFlowchartEndpointFromCanvasId } from "./flow-group-anchor-id";
import { toCanvasCenterFlowPosition, toFlowPosition } from "./flow-position";
import { fitCanvas } from "../diagram-canvas/canvas-fit";
import { toEventPoint } from "../diagram-canvas/canvas-pointer";
import { findConnectionTarget } from "./flow-connection-target";
import { useTapConnection } from "./use-tap-connection";

const doubleClickDelayMs = 280;

type UseCanvasActionsInput = {
  readonly clearEditingNode: () => void;
  readonly onClearSelection: () => void;
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onCreateNode: (position?: FlowchartPosition) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  readonly selectedElement: SelectedElement | undefined;
};

export function useCanvasActions({
  clearEditingNode,
  onClearSelection,
  onConnectElements,
  onCreateNode,
  onSelectElement,
  selectedElement,
}: UseCanvasActionsInput) {
  const tapConnection = useTapConnection({ onConnectElements, onSelectElement, selectedElement });
  const canvasRef = useRef<HTMLElement>(null);
  const paneClickTimeRef = useRef(0);
  const [reactFlowInstance, setReactFlowInstance] = useState<
    ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge> | undefined
  >();

  return {
    canvasRef,
    connection: tapConnection,
    fitView: () => {
      fitCanvas(reactFlowInstance);
    },
    handleAddNodeAtCenter: () => {
      onCreateNode(toCanvasCenterFlowPosition(canvasRef.current, reactFlowInstance));
    },
    handleConnect: (connection: Connection) => {
      connectElements(connection, onConnectElements);
    },
    /** つなぐ点でなく、箱の上やグループの枠の中で離しても、それにつなぐ。 */
    handleConnectEnd: (event: globalThis.MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const point = toEventPoint(event);
      if (state.isValid === true || state.fromNode === null) return;
      if (reactFlowInstance === undefined || point === undefined) return;
      const target = findConnectionTarget(
        reactFlowInstance.getNodes(),
        reactFlowInstance.screenToFlowPosition(point),
        state.fromNode,
      );
      if (target !== undefined) {
        connectElements({ source: state.fromNode.id, target }, onConnectElements);
      }
    },
    handleEdgeClick: (_: unknown, edge: FlowCanvasEdge) => {
      tapConnection.selectElement({ id: edge.id, type: "edge" });
    },
    handleNodeClick: (event: MouseEvent, node: FlowCanvasElement) => {
      if (node.type !== "flow-node" || event.shiftKey || event.metaKey || event.ctrlKey) {
        return;
      }

      tapConnection.selectElement({ id: node.id, type: "node" });
    },
    handlePaneClick: (event: MouseEvent) => {
      if (handleDoublePaneClick(event, paneClickTimeRef, reactFlowInstance, onCreateNode)) {
        return;
      }

      clearEditingNode();
      onClearSelection();
    },
    setReactFlowInstance,
  };
}

function handleDoublePaneClick(
  event: MouseEvent,
  paneClickTimeRef: RefObject<number>,
  reactFlowInstance: ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge> | undefined,
  onCreateNode: (position?: FlowchartPosition) => void,
): boolean {
  const currentTime = Date.now();
  const isDoubleClick = currentTime - paneClickTimeRef.current < doubleClickDelayMs;
  paneClickTimeRef.current = isDoubleClick ? 0 : currentTime;

  if (isDoubleClick) {
    onCreateNode(toFlowPosition(reactFlowInstance, event));
  }

  return isDoubleClick;
}

function connectElements(
  connection: Pick<Connection, "source" | "target">,
  onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void,
): void {
  if (connection.source === null || connection.target === null) {
    return;
  }

  onConnectElements(
    toFlowchartEndpointFromCanvasId(connection.source),
    toFlowchartEndpointFromCanvasId(connection.target),
  );
}
