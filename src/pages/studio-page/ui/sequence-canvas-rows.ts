import {
  type SequenceDiagram,
  type SequenceExtension,
  toSequenceFragmentBranches,
} from "../../../entities/flowchart";
import { messageRowHeight, toExtraLinesHeight } from "./sequence-canvas-geometry";
import type { SequenceTimelineRow } from "./sequence-canvas-timeline";
import { toFragmentTabLabel } from "./sequence-fragment-layout";
import type { NoteBoxWithoutY } from "./sequence-note-layout";

/** 文字が1行のときの行の高さ。枠の上端（見出し）・区切り・下端・空の区切りは、メッセージより低い。 */
const rowHeightByType = {
  empty: 44,
  "fragment-branch": 38,
  "fragment-end": 18,
  "fragment-start": 46,
  message: messageRowHeight,
} as const;

type RowsInput = {
  readonly extensions: readonly SequenceExtension[];
  readonly messages: SequenceDiagram["messages"];
  readonly noteBoxes: ReadonlyMap<string, NoteBoxWithoutY>;
  readonly timelineRows: readonly SequenceTimelineRow[];
  /** 最初の行の上端。 */
  readonly top: number;
};

/** 行の位置と高さ。行に書く文字が改行で増えた分だけ、その行を高くする。 */
export function toSequenceRows({ noteBoxes, timelineRows, top, ...texts }: RowsInput): {
  readonly bottom: number;
  readonly rowHeight: readonly number[];
  readonly rowTop: readonly number[];
} {
  const rowHeight = timelineRows.map((row) =>
    row.type === "note"
      ? Math.max(messageRowHeight, (noteBoxes.get(row.id)?.height ?? 0) + 28)
      : rowHeightByType[row.type] + toExtraLinesHeight(readRowText(row, texts)),
  );
  const heights = rowHeight.length === 0 ? [messageRowHeight] : rowHeight;
  const rowTop = toCumulativePositions(heights).map((position) => position + top);

  return {
    bottom: rowTop.at(-1) ?? top,
    rowHeight: heights,
    rowTop: rowTop.slice(0, heights.length),
  };
}

/** 行に書く文字。 */
function readRowText(
  row: SequenceTimelineRow,
  { extensions, messages }: Pick<RowsInput, "extensions" | "messages">,
): string {
  if (row.type === "message") {
    return messages.find((message) => message.id === row.id)?.label ?? "";
  }

  const fragment = extensions.find((extension) => extension.id === row.id);

  return fragment === undefined ? "" : readFragmentRowText(row, fragment);
}

function readFragmentRowText(row: SequenceTimelineRow, fragment: SequenceExtension): string {
  // 区切りの ID は、枠の中でだけ重ならない。
  if (row.type === "fragment-branch") {
    const branches = toSequenceFragmentBranches(fragment);

    return branches.find((branch) => branch.id === row.branchId)?.label ?? "";
  }

  return row.type === "fragment-start" ? toFragmentTabLabel(fragment) : "";
}

/** 0 から始めて、長さを順に足した位置。 */
export function toCumulativePositions(lengths: readonly number[]): readonly number[] {
  const positions = [0];

  lengths.forEach((length) => {
    positions.push((positions.at(-1) ?? 0) + length);
  });

  return positions;
}
