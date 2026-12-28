import type { QuotedText } from "../../../../shared/ui/comment-ports";

/** 前後の文を残す長さ。同じ文のどれか決まらないときだけ、長くする。 */
const contextLengths = [40, 160, 640];

type Surroundings = Pick<QuotedText, "after" | "before">;

/** 文のある所のうち、前後の文が一番よく合う所。決まらなければ、先に出てくるほう。なければ -1。 */
export function findPlace(
  text: string,
  { after = "", before = "", quote }: QuotedText,
  /** 前後の文では決まらないときに、優先する所。 */
  isPreferred: (place: number) => boolean = () => false,
): number {
  let best = { place: -1, score: -1 };
  if (quote === "") return best.place;
  for (let place = text.indexOf(quote); place !== -1; place = text.indexOf(quote, place + 1)) {
    const score =
      countSame(before.length, (index) => before.at(-1 - index) === text[place - 1 - index]) +
      countSame(after.length, (index) => after[index] === text[place + quote.length + index]) +
      (isPreferred(place) ? 0.5 : 0);
    if (score > best.score) best = { place, score };
  }
  return best.place;
}

function countSame(length: number, isSame: (index: number) => boolean): number {
  let count = 0;
  while (count < length && isSame(count)) count += 1;
  return count;
}

/** 同じ文がほかにもあるときに見分けられる、前後の文。 */
export function toSurroundings(
  before: string,
  after: string,
  isFound: (surroundings: Surroundings) => boolean,
): Surroundings {
  const choices = contextLengths.map((length) => ({
    after: dropHalfLetters(after.slice(0, length)),
    before: dropHalfLetters(before.slice(-length)),
  }));
  return choices.find((choice) => isFound(choice)) ?? choices[0];
}

/** 絵文字などの途中で切れたら、残った半分を除く。 */
function dropHalfLetters(text: string): string {
  return text.replaceAll(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/gu, "");
}
