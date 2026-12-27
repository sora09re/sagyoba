import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import type { PointerEvent } from "react";
import type { SequenceSelectionItem } from "../model/studio-tools/sequence-selection";

type BeginEndpointDrag = (
  event: PointerEvent<SVGCircleElement>,
  messageId: string,
  endpoint: "from" | "to",
) => void;

export type MessageChangeInput = Pick<
  SequenceDiagram["messages"][number],
  "fromParticipantId" | "label" | "toParticipantId" | "type"
>;

/**
 * キャンバスで選んでいるもの。選んだものだけに操作の欄を出す。
 * 枠の区切り（else など）の文字を直すときは、branchId でその区切りを指す。
 */
export type SequenceCanvasSelection = SequenceSelectionItem & {
  readonly branchId?: string;
};

/** キャンバスの図形が受け取る、選択・その場の編集・ドラッグの操作。 */
export type SequenceCanvasPointerHandlers = {
  readonly onBeginConnect: (event: PointerEvent<SVGRectElement>, participantIndex: number) => void;
  readonly onBeginEndpointDrag: BeginEndpointDrag;
  /** メッセージ・ノート・枠を上下にドラッグして、並べ替えたり枠に出し入れしたりする。 */
  readonly onBeginItemDrag: (event: PointerEvent<SVGElement>, itemId: string) => void;
  /** 上に置いたノートの左端・右端をドラッグして、またがる参加者を変える。 */
  readonly onBeginNoteResize: (
    event: PointerEvent<SVGElement>,
    noteId: string,
    edge: "left" | "right",
  ) => void;
  /** additive のときは、今の選択に足す（もう選んでいれば外す）。何も渡さなければ、選択を外す。 */
  readonly onSelect: (selection?: SequenceCanvasSelection, additive?: boolean) => void;
  readonly onStartEditing: (selection: SequenceCanvasSelection) => void;
};

/** Shift・⌘・Ctrl を押しながらのクリックは、選択に足す。 */
export function isAdditiveClick(event: {
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
}): boolean {
  return event.shiftKey || event.metaKey || event.ctrlKey;
}

export function isSameSelection(
  selection: SequenceCanvasSelection | readonly SequenceCanvasSelection[] | undefined,
  kind: SequenceCanvasSelection["kind"],
  id: string,
): boolean {
  return toSelections(selection).some(
    (candidate) => candidate.kind === kind && candidate.id === id,
  );
}

function toSelections(
  selection: SequenceCanvasSelection | readonly SequenceCanvasSelection[] | undefined,
): readonly SequenceCanvasSelection[] {
  if (selection === undefined) {
    return [];
  }

  return "kind" in selection ? [selection] : selection;
}
