/**
 * 縮めた図の上でも原寸で出す部品の、位置の CSS。
 * 図の中の位置だけを図と一緒に縮め、offset（部品の大きさに合わせたずれ）は縮めない。
 */
export function toShrunk(position: number, offset = 0): string {
  return `calc(${position}px * var(--sequence-shrink, 1) + ${offset}px)`;
}
