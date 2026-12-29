/** 文字の幅をおおまかに見積もる。全角は半角の倍とする。 */
export function toTextWidth(text: string): number {
  let width = 0;
  for (const character of text) width += (character.codePointAt(0) ?? 0) > 0xff ? 14 : 7.5;
  return width;
}
