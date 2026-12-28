import type { SyntaxNodeRef } from "@lezer/common";

const listPattern =
  /^(?<indent>[ \t]*)(?<mark>[-*+]|\d{1,9}[.)])(?<gap>[ \t]+|$)(?:\[(?<check>[ xX])\](?<after>[ \t]+|$))?/u;

type ListLine = {
  /** ToDo なら、印の文字の位置。 */
  readonly check: { readonly isDone: boolean; readonly offset: number } | undefined;
  /** 文が始まる位置。 */
  readonly contentStart: number;
  readonly indent: number;
  /** 点なら「•」、番号なら「1.」。 */
  readonly label: string;
  /** 中に入れる行を、どれだけ下げるか。 */
  readonly nestWidth: number;
};

/** 箇条書き・番号・ToDo の行を読む。ほかの行なら undefined。 */
export function readListLine(text: string): ListLine | undefined {
  const match = listPattern.exec(text);
  if (match?.groups === undefined) return undefined;
  const { check, gap = "", indent = "", mark = "" } = match.groups;
  return {
    check:
      check === undefined
        ? undefined
        : { isDone: check !== " ", offset: indent.length + mark.length + gap.length + 1 },
    contentStart: match[0].length,
    indent: indent.length,
    label: /\d/u.test(mark) ? mark : "•",
    nestWidth: mark.length + 1,
  };
}

/** リストの項目が、いくつのリストの中にあるか。 */
export function readListDepth(item: SyntaxNodeRef["node"]): number {
  let depth = 0;
  for (let { parent } = item; parent !== null; { parent } = parent) {
    if (parent.name === "ListItem") depth += 1;
  }
  return depth;
}
