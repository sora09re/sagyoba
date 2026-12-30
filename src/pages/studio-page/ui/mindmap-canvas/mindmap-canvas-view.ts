import type { MindmapTopicLayout } from "../../../../entities/flowchart";
import type { MindmapCanvasInstance } from "./mindmap-canvas-types";

/** 下は、重ねて置いた操作バーに隠れないように広く空ける。 */
const visibleMargin = { bottom: 88, left: 56, right: 32, top: 40 };

/** キー操作を続けられるように、トピックへフォーカスを移す。 */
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

/** トピックが画面からはみ出していたら、見える所まで図を動かす。 */
export function revealTopic(
  instance: MindmapCanvasInstance | undefined,
  canvas: HTMLElement | null,
  layouts: readonly MindmapTopicLayout[],
  topicId: string,
): void {
  const layout = layouts.find(({ topic }) => topic.id === topicId);
  if (instance === undefined || canvas === null || layout === undefined) return;
  const { height, width } = canvas.getBoundingClientRect();
  const { x, y, zoom } = instance.getViewport();
  const { position, size } = layout;
  const moveX = toMove(position.x * zoom + x, size.width * zoom, {
    end: width - visibleMargin.right,
    start: visibleMargin.left,
  });
  const moveY = toMove(position.y * zoom + y, size.height * zoom, {
    end: height - visibleMargin.bottom,
    start: visibleMargin.top,
  });
  if (moveX === 0 && moveY === 0) return;
  void instance.setViewport({ x: x + moveX, y: y + moveY, zoom }, { duration: 200 });
}

function toMove(
  start: number,
  length: number,
  visible: { readonly end: number; readonly start: number },
): number {
  if (start < visible.start) return visible.start - start;
  return Math.min(0, Math.max(visible.start - start, visible.end - start - length));
}
