import type { PointerEvent } from "react";
import type { SequenceDiagram } from "../model/sequence-diagram-types";
import type { SequenceDropTarget } from "../model/sequence-fragment-editing";
import { findNearestGap } from "./sequence-canvas-drop";
import {
  type ConnectDragState,
  type EndpointDragState,
  findNearestParticipant,
  participantCenterX,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import type { MessageChangeInput } from "./sequence-message-types";

type Participant = SequenceDiagram["participants"][number];
type Message = SequenceDiagram["messages"][number];

/** これより短いドラッグは、クリックとして扱いメッセージを作らない。 */
const minConnectDistance = 8;

type ConnectInput = SequenceDropTarget & {
  readonly fromParticipantId: string;
  readonly toParticipantId: string;
};

/**
 * ドラッグを離した場所から、メッセージの送信元・送信先と、差し込む位置を決める。
 * 枠の中で離したときは、その枠の中に差し込む。
 */
export function toConnectInput({
  connectDrag,
  metrics,
  participants,
  timelineLayout,
}: {
  readonly connectDrag: ConnectDragState;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly timelineLayout: SequenceTimelineLayout;
}): ConnectInput | undefined {
  const distance = Math.hypot(
    connectDrag.x - connectDrag.startX,
    connectDrag.y - connectDrag.startY,
  );
  const from = participants[connectDrag.fromIndex];
  const to = findNearestParticipant(metrics, participants, connectDrag.x);

  if (distance < minConnectDistance || from === undefined || to === undefined) {
    return undefined;
  }

  const gap = findNearestGap(metrics, timelineLayout.gaps, connectDrag.y);

  return {
    ...gap?.target,
    fromParticipantId: from.id,
    toParticipantId: to.id,
  };
}

export function updateDraggedEndpoint({
  endpointDrag,
  messages,
  metrics,
  onChangeMessage,
  participants,
}: {
  readonly endpointDrag: EndpointDragState;
  readonly messages: readonly Message[];
  readonly metrics: SequenceCanvasMetrics;
  readonly onChangeMessage: (messageId: string, input: MessageChangeInput) => void;
  readonly participants: readonly Participant[];
}) {
  const message = messages.find((candidate) => candidate.id === endpointDrag.messageId);
  const participant = findNearestParticipant(metrics, participants, endpointDrag.previewX);

  if (message === undefined || participant === undefined) {
    return;
  }

  onChangeMessage(
    message.id,
    endpointDrag.endpoint === "from"
      ? { ...message, fromParticipantId: participant.id }
      : { ...message, toParticipantId: participant.id },
  );
}

export function toConnectPreview(
  connectDrag: ConnectDragState,
  metrics: SequenceCanvasMetrics,
): { readonly fromX: number; readonly toX: number; readonly y: number } {
  return {
    fromX: participantCenterX(metrics, connectDrag.fromIndex),
    toX: connectDrag.x,
    y: connectDrag.y,
  };
}

/** ドラッグの間、ポインターを SVG に捕まえておく。 */
export function captureOnSvg(event: PointerEvent<SVGElement>): SVGSVGElement | null {
  const svg = event.currentTarget.ownerSVGElement;
  svg?.setPointerCapture(event.pointerId);
  return svg;
}

export function releasePointerCapture(event: PointerEvent<SVGSVGElement>): void {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
}
