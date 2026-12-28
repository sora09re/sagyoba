import type { PointerEvent } from "react";
import type { SequenceDropTarget } from "../model/sequence-fragment-editing";
import type { SequenceSlot } from "../model/sequence-fragment-tree";
import {
  participantCenterX,
  rowHeightAt,
  rowTopY,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import type { SequenceDropGap, SequenceTimelineLayout } from "./sequence-canvas-timeline";

/** メッセージ・ノート・枠を、上下にドラッグしている途中の状態。 */
export type ItemDragState = {
  readonly isActive: boolean;
  readonly itemId: string;
  /** ⌥ を押している間は、今の枠の区切りの中だけで並べ替える。 */
  readonly keepMembership: boolean;
  readonly pointer: { readonly x: number; readonly y: number };
  readonly startX: number;
  readonly startY: number;
};

/** 離したときに置く場所と、枠が変わるときの案内。 */
export type ItemDropPreview = {
  readonly hint: { readonly kind: "enter" | "leave"; readonly label: string } | undefined;
  readonly line: { readonly x1: number; readonly x2: number; readonly y: number };
  /** 入る先の枠。枠を目立たせるのに使う。 */
  readonly targetFragmentId: string | undefined;
  readonly target: SequenceDropTarget;
};

/** これより短いドラッグは、クリックとして扱う。 */
const minItemDragDistance = 6;

function toGapY(metrics: SequenceCanvasMetrics, gap: SequenceDropGap): number {
  return gap.at === "center"
    ? rowTopY(metrics, gap.row) + rowHeightAt(metrics, gap.row) / 2
    : rowTopY(metrics, gap.row);
}

/** y に一番近い置き場所。候補がなければ undefined。 */
export function findNearestGap(
  metrics: SequenceCanvasMetrics,
  gaps: readonly SequenceDropGap[],
  y: number,
): SequenceDropGap | undefined {
  let nearest: SequenceDropGap | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;

  gaps.forEach((gap) => {
    const distance = Math.abs(toGapY(metrics, gap) - y);

    if (distance < nearestDistance) {
      nearest = gap;
      nearestDistance = distance;
    }
  });

  return nearest;
}

export function toItemDropPreview({
  drag,
  labelOf,
  metrics,
  timelineLayout,
}: {
  readonly drag: ItemDragState;
  readonly labelOf: (slot: SequenceSlot) => string;
  readonly metrics: SequenceCanvasMetrics;
  readonly timelineLayout: SequenceTimelineLayout;
}): ItemDropPreview | undefined {
  const current = timelineLayout.slotById.get(drag.itemId) ?? {};
  const candidates = timelineLayout.gaps.filter(
    (gap) =>
      !gap.ancestors.includes(drag.itemId) &&
      (!drag.keepMembership || isSameSlot(gap.target, current)),
  );
  const gap = findNearestGap(metrics, candidates, drag.pointer.y);

  if (gap === undefined) {
    return undefined;
  }

  return {
    hint: toHint(current, gap, timelineLayout, labelOf),
    line: toIndicatorLine(metrics, gap),
    target: gap.target,
    targetFragmentId: gap.target.parentId,
  };
}

function isSameSlot(left: SequenceSlot, right: SequenceSlot): boolean {
  return left.parentId === right.parentId && left.sectionId === right.sectionId;
}

function toHint(
  current: SequenceSlot,
  gap: SequenceDropGap,
  timelineLayout: SequenceTimelineLayout,
  labelOf: (slot: SequenceSlot) => string,
): ItemDropPreview["hint"] {
  if (isSameSlot(current, gap.target)) {
    return undefined;
  }

  const currentAncestors = toAncestors(current, timelineLayout);
  const isOutward =
    gap.target.parentId === undefined || currentAncestors.includes(gap.target.parentId);

  return isOutward && current.parentId !== gap.target.parentId
    ? { kind: "leave", label: labelOf({ parentId: current.parentId }) }
    : { kind: "enter", label: labelOf(gap.target) };
}

/** 区切りを囲む枠を、内側から順に並べる。 */
function toAncestors(slot: SequenceSlot, timelineLayout: SequenceTimelineLayout): string[] {
  const ancestors: string[] = [];
  let parentId = slot.parentId;

  while (parentId !== undefined && !ancestors.includes(parentId)) {
    ancestors.push(parentId);
    parentId = timelineLayout.slotById.get(parentId)?.parentId;
  }

  return ancestors;
}

function toIndicatorLine(
  metrics: SequenceCanvasMetrics,
  gap: SequenceDropGap,
): ItemDropPreview["line"] {
  const y = toGapY(metrics, gap);
  const box =
    gap.target.parentId === undefined
      ? undefined
      : metrics.fragmentBoxById.get(gap.target.parentId);

  if (box !== undefined) {
    return { x1: box.x + 8, x2: box.x + box.width - 8, y };
  }

  const lastIndex = metrics.participantX.length - 1;

  return {
    x1: participantCenterX(metrics, 0) - 48,
    x2: participantCenterX(metrics, lastIndex) + 48,
    y,
  };
}

/**
 * 少し動かしたら、ドラッグを始める。始めたら、ポインターを SVG に捕まえておく。
 * ノートは横に動かしたときも始める。
 */
export function toMovedItemDrag(
  drag: ItemDragState,
  event: PointerEvent<SVGSVGElement>,
  point: ItemDragState["pointer"],
  canMoveSideways: boolean,
): ItemDragState {
  const isActive =
    drag.isActive ||
    Math.abs(point.y - drag.startY) >= minItemDragDistance ||
    (canMoveSideways && Math.abs(point.x - drag.startX) >= minItemDragDistance);

  if (isActive && !drag.isActive && !event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  return { ...drag, isActive, keepMembership: event.altKey, pointer: point };
}
