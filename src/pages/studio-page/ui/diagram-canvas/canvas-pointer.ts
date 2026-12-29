import type { Edge, FinalConnectionState, Node, ReactFlowInstance } from "@xyflow/react";
import { useRef } from "react";
import type { TextDiagramPosition } from "../../../../entities/flowchart";

const doubleClickDelayMs = 280;

/** 空いている場所のダブルクリックと、1回のクリック（選択を外す）を分ける。 */
export function usePaneDoubleClick(
  onDoubleClick: (point: TextDiagramPosition) => void,
  onClick: () => void,
) {
  const lastClickRef = useRef(0);
  return (event: { readonly clientX: number; readonly clientY: number }) => {
    const now = Date.now();
    const isDouble = now - lastClickRef.current < doubleClickDelayMs;
    lastClickRef.current = isDouble ? 0 : now;
    if (isDouble) onDoubleClick({ x: event.clientX, y: event.clientY });
    else onClick();
  };
}

/** つなぐ点でなく箱の上で離したときの、線の両端の箱。線をつなげない箱は isTarget で除く。 */
export function findDroppedNodes<TNode extends Node, TEdge extends Edge>(
  instance: ReactFlowInstance<TNode, TEdge> | undefined,
  event: MouseEvent | TouchEvent,
  { fromNode, isValid }: FinalConnectionState,
  isTarget: (node: TNode) => boolean = () => true,
): { readonly source: string; readonly target: string } | undefined {
  const point = toEventPoint(event);
  if (isValid === true || fromNode === null) return undefined;
  if (instance === undefined || point === undefined) return undefined;
  const target = findNodeAt(instance, instance.screenToFlowPosition(point), isTarget);
  return target === undefined ? undefined : { source: fromNode.id, target };
}

function findNodeAt<TNode extends Node, TEdge extends Edge>(
  instance: ReactFlowInstance<TNode, TEdge>,
  point: TextDiagramPosition,
  isTarget: (node: TNode) => boolean,
): string | undefined {
  const targets = instance.getNodes().filter((node) => isTarget(node));
  return targets.find(({ measured, position }) => {
    const width = measured?.width ?? 0;
    const height = measured?.height ?? 0;
    return (
      point.x >= position.x &&
      point.x <= position.x + width &&
      point.y >= position.y &&
      point.y <= position.y + height
    );
  })?.id;
}

export function roundPosition(position: TextDiagramPosition): TextDiagramPosition {
  return { x: Math.round(position.x), y: Math.round(position.y) };
}

export function waitForFrame(): Promise<void> {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

export function toEventPoint(event: MouseEvent | TouchEvent): TextDiagramPosition | undefined {
  if (event instanceof MouseEvent) return { x: event.clientX, y: event.clientY };
  const touch = event.changedTouches[0];
  return touch === undefined ? undefined : { x: touch.clientX, y: touch.clientY };
}

export function toElementCenter(element: HTMLElement | null): TextDiagramPosition {
  const bounds = element?.getBoundingClientRect();
  return bounds === undefined
    ? { x: 0, y: 0 }
    : { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
}
