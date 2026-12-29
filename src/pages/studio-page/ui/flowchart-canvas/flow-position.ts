import type { ReactFlowInstance } from "@xyflow/react";
import type { MouseEvent } from "react";
import type { FlowchartPosition } from "@/entities/flowchart";
import type { FlowCanvasElement } from "./flow-canvas-types";
import type { FlowCanvasEdge } from "./flow-edge";

type FlowchartReactFlowInstance = ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge>;

export function toFlowPosition(
  reactFlowInstance: FlowchartReactFlowInstance | undefined,
  event: MouseEvent,
): FlowchartPosition | undefined {
  return reactFlowInstance?.screenToFlowPosition({
    x: event.clientX,
    y: event.clientY,
  });
}

export function toCanvasCenterFlowPosition(
  canvasElement: HTMLElement | null,
  reactFlowInstance: FlowchartReactFlowInstance | undefined,
): FlowchartPosition | undefined {
  if (canvasElement === null) {
    return undefined;
  }

  const bounds = canvasElement.getBoundingClientRect();

  return reactFlowInstance?.screenToFlowPosition({
    x: bounds.left + bounds.width / 2,
    y: bounds.top + bounds.height / 2,
  });
}
