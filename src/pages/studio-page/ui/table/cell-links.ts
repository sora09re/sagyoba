/** セルの文の一部。href があれば、リンク。 */
export type CellPart = {
  readonly href: string | undefined;
  readonly start: number;
  readonly text: string;
};

/** 画像の `![名前](場所)` は、書いたまま出す。 */
const linkPattern = /(?<![!\\])\[((?:\\.|[^\\[\]])+)\]\(([^\s()]+)\)/gu;

/** セルの文を、`[名前](order.mmd)` のリンクと、それ以外に分ける。ほかの記号は、書いたまま出す。 */
export function toCellParts(text: string): readonly CellPart[] {
  const links = [...text.matchAll(linkPattern)];
  const parts = links.flatMap((link, index) => {
    const previous = links.at(index - 1);
    const start = index === 0 || previous === undefined ? 0 : previous.index + previous[0].length;
    return [
      { href: undefined, start, text: text.slice(start, link.index) },
      { href: link[2], start: link.index, text: link[1].replaceAll(/\\([!-/:-@[-`{-~])/gu, "$1") },
    ];
  });
  const last = links.at(-1);
  const end = last === undefined ? 0 : last.index + last[0].length;
  return [...parts, { href: undefined, start: end, text: text.slice(end) }].filter(
    (part) => part.text !== "",
  );
}
