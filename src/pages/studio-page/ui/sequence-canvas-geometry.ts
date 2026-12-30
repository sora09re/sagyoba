import type { PointerEvent } from "react";
import type { SequenceDiagram, SequenceFragmentKind } from "../../../entities/flowchart";

/** 枠の位置と大きさ。区切りの線の高さも持つ。 */
export type SequenceFragmentBox = {
  readonly branches: readonly {
    readonly branchId: string;
    readonly label: string;
    readonly y: number;
  }[];
  readonly depth: number;
  readonly height: number;
  readonly id: string;
  readonly kind: SequenceFragmentKind;
  readonly label: string;
  readonly tabLabel: string;
  readonly tabWidth: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

export type GapConstraint = {
  readonly distance: number;
  readonly high: number;
  readonly low: number;
};

export const messageRowHeight = 76;
export const participantBoxHeight = 54;
export const participantBoxMinWidth = 144;
export const participantTopY = 12;
export const selfMessageWidth = 72;
export const selfMessageLabelInset = 10;
export const selfMessageLoopHeight = 28;
export const noteLineHeight = 16;
export const notePadding = 14;

export type EndpointDragState = {
  readonly endpoint: "from" | "to";
  readonly messageId: string;
  readonly previewX: number;
};

/** 生命線から別の生命線へドラッグして、メッセージを作っている途中の状態。 */
export type ConnectDragState = {
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly x: number;
  readonly y: number;
};

export type SequenceNoteBox = {
  readonly height: number;
  readonly lines: readonly string[];
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

/**
 * キャンバスの寸法。参加者の位置と幅、行の位置と高さは、文字の長さに合わせて決める。
 */
export type SequenceCanvasMetrics = {
  readonly bottomParticipantY: number;
  readonly height: number;
  readonly lifelineEndY: number;
  readonly lifelineStartY: number;
  readonly fragmentBoxById: ReadonlyMap<string, SequenceFragmentBox>;
  readonly messageStartY: number;
  readonly noteBoxById: ReadonlyMap<string, SequenceNoteBox>;
  readonly participantWidth: readonly number[];
  readonly participantX: readonly number[];
  readonly rowHeight: readonly number[];
  readonly rowTop: readonly number[];
  readonly width: number;
};

export function participantCenterX(metrics: SequenceCanvasMetrics, index: number): number {
  return metrics.participantX[index] ?? metrics.participantX[0] ?? 0;
}

export function participantWidthAt(metrics: SequenceCanvasMetrics, index: number): number {
  return metrics.participantWidth[index] ?? participantBoxMinWidth;
}

export function rowTopY(metrics: SequenceCanvasMetrics, rowIndex: number): number {
  const lastIndex = metrics.rowTop.length - 1;

  if (rowIndex <= lastIndex) {
    return metrics.rowTop[Math.max(0, rowIndex)] ?? metrics.messageStartY;
  }

  return rowBottomY(metrics, lastIndex) + (rowIndex - lastIndex - 1) * messageRowHeight;
}

export function rowHeightAt(metrics: SequenceCanvasMetrics, rowIndex: number): number {
  return metrics.rowHeight[rowIndex] ?? messageRowHeight;
}

export function rowBottomY(metrics: SequenceCanvasMetrics, rowIndex: number): number {
  return rowTopY(metrics, rowIndex) + rowHeightAt(metrics, rowIndex);
}

/** メッセージの線を引く高さ。行の下寄りに置き、上に文字を書く余白を残す。 */
export function messageLineY(metrics: SequenceCanvasMetrics, rowIndex: number): number {
  return rowTopY(metrics, rowIndex) + rowHeightAt(metrics, rowIndex) / 2 + 4;
}

export function findNearestParticipant(
  metrics: SequenceCanvasMetrics,
  participants: readonly SequenceDiagram["participants"][number][],
  x: number,
): SequenceDiagram["participants"][number] | undefined {
  let nearestParticipant = participants[0];
  let nearestDistance = Number.POSITIVE_INFINITY;

  participants.forEach((participant, index) => {
    const distance = Math.abs(participantCenterX(metrics, index) - x);

    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestParticipant = participant;
    }
  });

  return nearestParticipant;
}

export function toSvgPoint(
  event: PointerEvent<SVGElement>,
  svg: SVGSVGElement | null,
  metrics: SequenceCanvasMetrics,
): { readonly x: number; readonly y: number } {
  if (svg === null) {
    return { x: 0, y: 0 };
  }

  const rect = svg.getBoundingClientRect();
  const ratioX = rect.width === 0 ? 0 : (event.clientX - rect.left) / rect.width;
  const ratioY = rect.height === 0 ? 0 : (event.clientY - rect.top) / rect.height;

  return {
    x: clamp(ratioX * metrics.width, 0, metrics.width),
    y: clamp(ratioY * metrics.height, 0, metrics.height),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
