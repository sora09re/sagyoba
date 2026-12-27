import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import type { SequenceCanvasMetrics } from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { useSequenceCanvasDrags } from "./use-sequence-canvas-drags";
import {
  type SequenceSelectionInput,
  useSequenceCanvasSelection,
} from "./use-sequence-canvas-selection";
import { useSequenceTapConnection } from "./use-sequence-tap-connection";

type Participant = SequenceDiagram["participants"][number];
type Message = SequenceDiagram["messages"][number];

export type SequenceInteractionInput = SequenceSelectionInput & {
  readonly messages: readonly Message[];
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly timelineLayout: SequenceTimelineLayout;
};

/**
 * シーケンス図キャンバスの操作をまとめる。
 * 選んだもの（複数でもよい）と、その場で直しているものを持ち、
 * 生命線どうしのドラッグでメッセージを作り、メッセージなどの上下のドラッグで並べ替える。
 */
export function useSequenceCanvasInteraction(input: SequenceInteractionInput) {
  const selectionState = useSequenceCanvasSelection(input);
  const connection = useSequenceTapConnection({
    onConnect: (fromParticipantId, toParticipantId) =>
      void selectionState.addAndEdit("message", () =>
        input.actions.onInsertMessage({ fromParticipantId, toParticipantId }),
      ),
    select: selectionState.select,
    selection: selectionState.selection,
  });
  const drags = useSequenceCanvasDrags({
    ...input,
    ...selectionState,
    onPressLifeline: connection.pressLifeline,
    select: connection.select,
  });

  return { ...selectionState, ...drags, connection, select: connection.select };
}
