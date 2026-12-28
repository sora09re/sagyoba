import { createStoredWidth } from "../../../../shared/lib/storage";

/** 左右に並べたときの、左の幅の割合（%）。初めは半分ずつにする。 */
export const defaultPaneShare = 50;
/** split-panes.css の、左右それぞれに残す幅とそろえる。 */
const minPaneWidth = 280;
const minPaneRatio = 0.4;

/** 左の幅を、どちらも読める幅が残るように収める。 */
export function limitPaneWidth(width: number, panesWidth: number): number {
  const min = Math.min(minPaneWidth, panesWidth * minPaneRatio);
  return Math.max(min, Math.min(width, panesWidth - min));
}

/** 画面の大きさが変わっても同じ割合で出せるよう、割合で覚える。 */
export const { read: readPaneShare, store: storePaneShare } = createStoredWidth(
  "sagyoba:pane-share",
  { initial: defaultPaneShare, min: 1 },
);
