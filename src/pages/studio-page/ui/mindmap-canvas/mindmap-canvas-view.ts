import type { Viewport } from "@xyflow/react";
import type { MindmapTopicLayout } from "../../../../entities/flowchart";
import { canvasMinZoom } from "../diagram-canvas/canvas-fit";
import type { MindmapCanvasInstance } from "./mindmap-canvas-types";

const toolbarOverlayHeight = 88;
const visibleMargin = { bottom: toolbarOverlayHeight, left: 56, right: 32, top: 64 };

export function focusTopic(canvas: HTMLElement | null, topicId: string): void {
  canvas
    ?.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(topicId)}"]`)
    ?.focus({ preventScroll: true });
}

export function revealFocusedTopic(
  instance: MindmapCanvasInstance | undefined,
  layouts: readonly MindmapTopicLayout[],
  topicId: string,
): void {
  const node = document.activeElement;
  if (!(node instanceof HTMLElement) || node.dataset.id !== topicId) return;
  revealTopic(instance, node.closest<HTMLElement>(".mindmap-canvas-panel"), layouts, topicId);
}

export function revealTopic(
  instance: MindmapCanvasInstance | undefined,
  canvas: HTMLElement | null,
  layouts: readonly MindmapTopicLayout[],
  topicId: string,
): void {
  const layout = layouts.find(({ topic }) => topic.id === topicId);
  if (instance === undefined || canvas === null || layout === undefined) return;
  const current = instance.getViewport();
  moveView(instance, toViewport(current, toBounds([layout]), toVisibleArea(canvas)));
}

export function revealMap(
  instance: MindmapCanvasInstance | undefined,
  canvas: HTMLElement | null,
  layouts: readonly MindmapTopicLayout[],
): void {
  if (instance === undefined || canvas === null || layouts.length === 0) return;
  const visible = toVisibleArea(canvas);
  const map = toBounds(layouts);
  const fitZoom = Math.min(
    (visible.right - visible.left) / (map.right - map.left),
    (visible.bottom - visible.top) / (map.bottom - map.top),
  );
  const current = instance.getViewport();
  const zoom = Math.max(canvasMinZoom, Math.min(current.zoom, fitZoom));
  const root = toBounds(layouts.slice(0, 1));
  moveView(instance, toViewport({ ...current, zoom }, zoom > fitZoom ? root : map, visible));
}

type Area = {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
};

function toVisibleArea(canvas: HTMLElement): Area {
  const { height, width } = canvas.getBoundingClientRect();
  return {
    bottom: height - visibleMargin.bottom,
    left: visibleMargin.left,
    right: width - visibleMargin.right,
    top: visibleMargin.top,
  };
}

function toBounds(layouts: readonly MindmapTopicLayout[]): Area {
  return {
    bottom: Math.max(...layouts.map(({ position, size }) => position.y + size.height)),
    left: Math.min(...layouts.map(({ position }) => position.x)),
    right: Math.max(...layouts.map(({ position, size }) => position.x + size.width)),
    top: Math.min(...layouts.map(({ position }) => position.y)),
  };
}

function toViewport({ x, y, zoom }: Viewport, target: Area, visible: Area): Viewport {
  const moveX = toMove(target.left * zoom + x, (target.right - target.left) * zoom, {
    end: visible.right,
    start: visible.left,
  });
  const moveY = toMove(target.top * zoom + y, (target.bottom - target.top) * zoom, {
    end: visible.bottom,
    start: visible.top,
  });
  return { x: x + moveX, y: y + moveY, zoom };
}

function moveView(instance: MindmapCanvasInstance, next: Viewport): void {
  const { x, y, zoom } = instance.getViewport();
  if (next.x === x && next.y === y && next.zoom === zoom) return;
  void instance.setViewport(next, { duration: 200 });
}

function toMove(
  start: number,
  length: number,
  visible: { readonly end: number; readonly start: number },
): number {
  if (start < visible.start) return visible.start - start;
  return Math.min(0, Math.max(visible.start - start, visible.end - start - length));
}
