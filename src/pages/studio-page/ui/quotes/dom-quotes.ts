import type { CommentedText, QuotedText, QuoteSelection } from "./commented-text";
import { findPlace, toSurroundings } from "./quote-places";

/** 描かれた文の中で、コメントを付けられる所。 */
export type QuoteSource = {
  /** 段落や発言の切れ目を、空白として数えるか。 */
  readonly hasBreaks: boolean;
  /** この要素の中の文を、付けられる文として数えるか。 */
  readonly isShown: (parent: Element) => boolean;
  readonly root: Element;
};

/** 1文字の場所。at は、全体の文の中での位置。 */
type TextPlace = { readonly at: number; readonly node: Node; readonly offset: number };
export type MarkedQuote = { readonly id: string | undefined; readonly range: Range };
type Point = { readonly x: number; readonly y: number };

const blockSelector = "blockquote, dd, div, dt, h1, h2, h3, h4, h5, h6, li, p, pre, td, th";

/** 選んでいる所の文。段落や発言をまたいだら、間を空ける。文がなければ空。 */
export function readRangeText(source: QuoteSource, range: Range): string {
  const { places, text } = readSource(source);
  const inside = places.filter(({ node, offset }) => isInside(range, node, offset));
  const [first] = inside;
  const last = inside.at(-1);
  return last === undefined ? "" : toOneLine(text.slice(first.at, last.at + 1));
}

function isInside(range: Range, node: Node, offset: number): boolean {
  return range.comparePoint(node, offset) >= 0 && range.comparePoint(node, offset + 1) <= 0;
}

/** 選んでいる文の、前後の文。 */
export function readSurroundings(
  source: QuoteSource,
  range: Range,
  quote: string,
): Pick<QuoteSelection, "after" | "before" | "isAt"> {
  const { letters, places, text } = readSource(source);
  const start = places.findIndex(({ node, offset }) => range.comparePoint(node, offset) >= 0);
  const end = start + toLetters(quote).length;
  const isAt = (quoted: QuotedText) => findLetters(letters, quoted) === start;
  const surroundings = toSurroundings(
    toOneLine(text.slice(0, places.at(start)?.at)),
    toOneLine(text.slice((places.at(end - 1)?.at ?? text.length) + 1)),
    (found) => isAt({ ...found, quote }),
  );
  return { ...surroundings, isAt };
}

/**
 * 同じ文のある所。段落の切れ目や改行は、書き方によって変わるので、空白と大文字・小文字の違いは見ない。
 */
export function findQuote(source: QuoteSource, quoted: QuotedText): Range | undefined {
  const { letters, places } = readSource(source);
  const start = findLetters(letters, quoted);
  if (start === -1) return undefined;
  const first = places[start];
  const last = places[start + toLetters(quoted.quote).length - 1];
  const range = source.root.ownerDocument.createRange();
  range.setStart(first.node, first.offset);
  range.setEnd(last.node, last.offset + 1);
  return range;
}

export function findMarks(
  source: QuoteSource,
  comments: readonly CommentedText[],
): readonly MarkedQuote[] {
  return comments.flatMap(({ id, ...quoted }) => {
    const range = findQuote(source, quoted);
    return range === undefined ? [] : [{ id, range }];
  });
}

/** その位置にある目印の、会話の ID。 */
export function findMarkAt(marks: readonly MarkedQuote[], { x, y }: Point): string | undefined {
  return marks.find(({ range }) =>
    [...range.getClientRects()].some(
      ({ bottom, left, right, top }) => x >= left && x <= right && y >= top && y <= bottom,
    ),
  )?.id;
}

function findLetters(letters: string, { after = "", before = "", quote }: QuotedText): number {
  return findPlace(letters, {
    after: toLetters(after),
    before: toLetters(before),
    quote: toLetters(quote),
  });
}

/** 全体の文と、空白を除いた文と、その1文字ずつの場所。 */
function readSource(source: QuoteSource) {
  const places: TextPlace[] = [];
  let letters = "";
  let text = "";
  for (const { isAfterBreak, node } of listTexts(source)) {
    if (isAfterBreak) text += "\n";
    const value = node.nodeValue ?? "";
    for (let offset = 0; offset < value.length; offset += 1) {
      const letter = toLetters(value[offset]).slice(0, 1);
      if (letter === "") continue;
      letters += letter;
      places.push({ at: text.length + offset, node, offset });
    }
    text += value;
  }
  return { letters, places, text };
}

/** 数える文と、その前に段落や発言の切れ目があるか。 */
function listTexts({ hasBreaks, isShown, root }: QuoteSource) {
  const texts: { readonly isAfterBreak: boolean; readonly node: Node }[] = [];
  let lastBlock: Element | null | undefined;
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.parentElement === null || !isShown(node.parentElement)) continue;
    const block = node.parentElement.closest(blockSelector);
    texts.push({ isAfterBreak: hasBreaks && texts.length > 0 && block !== lastBlock, node });
    lastBlock = block;
  }
  return texts;
}

function toOneLine(text: string): string {
  return text.replaceAll(/\s+/gu, " ");
}

function toLetters(text: string): string {
  return text.replaceAll(/\s+/gu, "").toLowerCase();
}
