import { getGroupTypeLabel } from "./c4-labels";
import { getGroupNotation } from "./flowchart-node-kinds";
import { countWrappedLines } from "./flowchart-node-geometry";
import type { FlowchartGroup, FlowchartMode } from "./types";

/** 枠と中身のあいだの余白。キャンバスの枠と自動整列で同じ値を使う。 */
export const flowchartGroupPadding = 36;

// キャンバスの .flow-group-label と同じ値。ラベルは枠の上の線に重ねて、上へ 13px はみ出して置く。
// 子の枠のラベルも子の枠の上へ同じだけはみ出すので、余白をラベルの高さ＋間にすれば、
// ラベルは中のノードとも、子の枠のラベルとも重ならない。
const labelLineHeight = 12 * 1.4;
const labelBlockPadding = 3 * 2 + 1 * 2;
const labelInlinePadding = 10 * 2 + 1 * 2;
/** ラベルの最大の幅は、枠の幅から左右の 16px ずつを引いた幅（max-width: calc(100% - 32px)）。 */
const labelInlineMargin = 32;
/** ラベルの下と、中のノードや子の枠のラベルとのあいだに空ける幅。 */
const labelGap = 10;

type GroupLabelSource = Pick<FlowchartGroup, "id" | "kind" | "label" | "technology">;

/**
 * 枠の上の余白。ラベルが折り返して高くなっても、中のノードや、子の枠のラベル（子の枠の上へはみ出す）と
 * 重ならないよう、ラベルの高さに合わせて広げる。
 * 折り返すのは、デプロイメントノードのラベル（名前の次の行に「[デプロイメントノード: 技術]」を書き、枠の幅で折り返す）。
 * ほかの枠のラベルは、名前の中の改行でだけ行を分け、はみ出す分は省略する。
 */
export function toFlowchartGroupTopPadding(
  group: GroupLabelSource,
  groups: readonly Pick<FlowchartGroup, "parentGroupId">[],
  mode: FlowchartMode | undefined,
  frameWidth: number,
): number {
  const labelHeight = toGroupLabelHeight(group, groups, mode, frameWidth);

  return Math.max(flowchartGroupPadding, Math.ceil(labelHeight + labelGap));
}

function toGroupLabelHeight(
  group: GroupLabelSource,
  groups: readonly Pick<FlowchartGroup, "parentGroupId">[],
  mode: FlowchartMode | undefined,
  frameWidth: number,
): number {
  if (getGroupNotation(group, mode) !== "deployment-node") {
    return group.label.split("\n").length * labelLineHeight + labelBlockPadding;
  }

  const textWidth = frameWidth - labelInlineMargin - labelInlinePadding;
  const typeLabel = getGroupTypeLabel(group, groups, mode);
  const lines = typeLabel === undefined ? [group.label] : [group.label, `[${typeLabel}]`];

  return countWrappedLines(lines.join("\n"), textWidth) * labelLineHeight + labelBlockPadding;
}
