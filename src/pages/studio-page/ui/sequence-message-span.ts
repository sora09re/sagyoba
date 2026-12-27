import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import { selfMessageLabelInset, selfMessageWidth } from "./sequence-canvas-geometry";
import { measureSequenceText } from "./sequence-text-measure";

type Message = SequenceDiagram["messages"][number];
type Span = { readonly left: number; readonly right: number };

/** メッセージの両端の生命線の位置。 */
function toMessageEnds(
  message: Message,
  rawX: readonly number[],
  indexById: ReadonlyMap<string, number>,
): { readonly fromX: number; readonly toX: number } {
  const fromX = rawX[indexById.get(message.fromParticipantId) ?? 0] ?? 0;
  const toX = rawX[indexById.get(message.toParticipantId) ?? 0] ?? fromX;

  return { fromX, toX };
}

/** メッセージの文字（自分あてのときは線の輪も）が占める左右。 */
export function toMessageLabelSpan(
  message: Message,
  rawX: readonly number[],
  indexById: ReadonlyMap<string, number>,
): Span {
  const { fromX, toX } = toMessageEnds(message, rawX, indexById);
  const labelWidth = measureSequenceText(message.label, "message");

  if (fromX === toX) {
    return {
      left: fromX,
      right: fromX + Math.max(selfMessageWidth, selfMessageLabelInset + labelWidth) + 8,
    };
  }

  const center = (fromX + toX) / 2;

  return { left: center - (labelWidth + 8) / 2, right: center + (labelWidth + 8) / 2 };
}

/**
 * 枠の中身としてのメッセージの左右。文字の幅だけでなく、送信元から送信先までの線を覆う。
 * 離れた参加者どうしのメッセージでも、Mermaid のプレビューと同じく両端の生命線を枠に入れる。
 */
export function toMessageFrameSpan(
  message: Message,
  rawX: readonly number[],
  indexById: ReadonlyMap<string, number>,
): Span {
  const { fromX, toX } = toMessageEnds(message, rawX, indexById);
  const label = toMessageLabelSpan(message, rawX, indexById);

  return {
    left: Math.min(label.left, fromX, toX),
    right: Math.max(label.right, fromX, toX),
  };
}
