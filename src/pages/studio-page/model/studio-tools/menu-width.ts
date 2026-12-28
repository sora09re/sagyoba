import { createStoredWidth } from "../../../../shared/lib/storage";

/** studio-page.css の初めの幅とそろえる。 */
export const defaultMenuWidth = 252;
/** 一番上の名前とボタンが、1行に収まる幅。 */
const minMenuWidth = 200;
const maxMenuWidth = 640;

/** 図やノートを見る所を、画面の半分は残す。 */
export function limitMenuWidth(width: number, windowWidth: number): number {
  const max = Math.min(maxMenuWidth, windowWidth / 2);
  return Math.round(Math.max(minMenuWidth, Math.min(width, max)));
}

export const { read: readMenuWidth, store: storeMenuWidth } = createStoredWidth(
  "sagyoba:menu-width",
  { initial: defaultMenuWidth, min: minMenuWidth },
);
