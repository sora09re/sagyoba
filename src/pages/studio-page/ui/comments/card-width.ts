import { createStoredWidth } from "../../../../shared/lib/storage";

/** comment-card-resize.css の初めの幅とそろえる。 */
export const defaultCardWidth = 320;
const minCardWidth = 260;
/** 左右の端にあるパネルの取っ手を隠さないだけ空ける。 */
const sideGap = 60;
const minCardHeight = 120;

export function limitCardWidth(width: number, surfaceWidth: number): number {
  return Math.round(Math.max(minCardWidth, Math.min(width, surfaceWidth - sideGap)));
}

export function limitCardHeight(height: number): number {
  return Math.round(Math.max(minCardHeight, height));
}

export const { read: readCardWidth, store: storeCardWidth } = createStoredWidth(
  "sagyoba:comment-card-width",
  { initial: defaultCardWidth, min: minCardWidth },
);
