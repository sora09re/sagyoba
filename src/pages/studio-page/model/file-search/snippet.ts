import { toComparable } from "../../../../shared/lib/storage";
import type { Passage } from "./passages";

const lengthBefore = 16;
const maxLength = 120;

export type SnippetPart = {
  readonly isMatch: boolean;
  readonly start: number;
  readonly text: string;
};

/** 見つかった言葉が見えるように切り出した文を、言葉とそれ以外に分ける。 */
export function toSnippet(
  { raw, readable }: Pick<Passage, "raw" | "readable">,
  words: readonly string[],
): readonly SnippetPart[] {
  // リンクの行き先のように、読みやすくした文には出ない所で見つかることもある。
  const isReadable = words.some((word) => toComparable(readable).includes(word));
  const text = isReadable ? readable : raw;
  const pattern = toPattern(words);
  const first = Math.max(0, text.search(pattern));
  const start = first > lengthBefore * 2 ? first - lengthBefore : 0;
  const end = start + maxLength;
  // 絵文字などの途中で切ったときの、半分だけの文字は外す。
  const shown = text.slice(start, end).replaceAll(/\p{Surrogate}/gu, "");
  const snippet = `${start > 0 ? "…" : ""}${shown}${end < text.length ? "…" : ""}`;
  return splitByPattern(snippet, pattern);
}

function splitByPattern(text: string, pattern: RegExp): readonly SnippetPart[] {
  let start = 0;
  // 囲んで分けると、奇数番目が見つかった言葉になる。
  return text.split(pattern).flatMap((part, index) => {
    const place = { isMatch: index % 2 === 1, start, text: part };
    start += part.length;
    return part === "" ? [] : [place];
  });
}

/** 長い言葉を先に比べて、短い言葉の所で切れないようにする。 */
function toPattern(words: readonly string[]): RegExp {
  const parts = words
    .toSorted((left, right) => right.length - left.length)
    .map((word) => word.replaceAll(/[\\^$.*+?()[\]{}|/]/gu, String.raw`\$&`));
  return new RegExp(`(${parts.join("|")})`, "iu");
}
