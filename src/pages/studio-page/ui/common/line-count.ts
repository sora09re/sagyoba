/** 文字の行の数。何も書いていないときも1行と数える。 */
export function toLineCount(text: string): number {
  return text.split("\n").length;
}
