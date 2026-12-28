import type {
  CommentedText,
  QuotedText,
  QuoteSelection,
} from "../../../../shared/ui/comment-ports";
import {
  findMarkAt,
  findQuote,
  readRangeText,
  readSurroundings,
  type MarkedQuote,
  type QuoteSource,
} from "./dom-quotes";

type MarkedChat = { readonly key: string; readonly marks: readonly MarkedQuote[] };

const markedChats = new WeakMap<HTMLElement, MarkedChat>();
/** 左右に並べた会話で、同じ目印を使う。 */
const highlightName = "commented";

/** 発言の本文だけを数える。書いた人の名前や時刻は、後から変わる。 */
const toSource = (chat: HTMLElement): QuoteSource => ({
  hasBreaks: true,
  isShown: (parent) => parent.closest(".comment-message-text") !== null,
  root: chat,
});

export function readChatSelection(chat: HTMLElement): QuoteSelection | undefined {
  const selection = document.getSelection();
  if (selection === null || selection.isCollapsed) return undefined;
  const range = selection.getRangeAt(0);
  if (!range.intersectsNode(chat)) return undefined;
  const source = toSource(chat);
  const quote = readRangeText(source, range);
  const box = [...range.getClientRects()].at(-1);
  if (quote === "" || box === undefined) return undefined;
  const { bottom, right: x, top } = box;
  return { ...readSurroundings(source, range, quote), bottom, quote, top, x };
}

export function showChatQuote(chat: HTMLElement, quoted: QuotedText): void {
  const range = findQuote(toSource(chat), quoted);
  range?.startContainer.parentElement?.scrollIntoView({ block: "center" });
}

/** 発言の文に目印を付ける。発言が増えたり描き直されたりしたら、付け直す。 */
export function markChatQuotes(chat: HTMLElement, comments: readonly CommentedText[]): void {
  const marked = markedChats.get(chat);
  if (comments.length === 0 && marked === undefined) return;
  const key = JSON.stringify([comments, comments.length === 0 ? "" : chat.textContent]);
  if (marked !== undefined && isCurrent(marked, key)) return;
  const source = toSource(chat);
  const marks = comments.flatMap(({ id, ...quoted }) => {
    const range = findQuote(source, quoted);
    return range === undefined ? [] : [{ id, range }];
  });
  markedChats.set(chat, { key, marks });
  replaceHighlights(
    marked?.marks.map(({ range }) => range) ?? [],
    marks.map(({ range }) => range),
  );
}

/** 描き直されて文が消えると、範囲は空になる。 */
function isCurrent({ key, marks }: MarkedChat, wantedKey: string): boolean {
  return key === wantedKey && marks.every(({ range }) => !range.collapsed);
}

/** 並べたもう1つの会話の目印は残す。閉じた会話の目印は、ここで捨てる。 */
function replaceHighlights(old: readonly Range[], added: readonly Range[]): void {
  const highlight = CSS.highlights.get(highlightName) ?? new Highlight();
  for (const range of highlight) {
    if (range instanceof Range && (old.includes(range) || !range.startContainer.isConnected))
      highlight.delete(range);
  }
  for (const range of added) highlight.add(range);
  CSS.highlights.set(highlightName, highlight);
}

/** その位置にある目印の、会話の ID。文を選んだだけのときや、リンクを押したときは undefined。 */
export function findChatCommentAt(
  chat: HTMLElement,
  point: { readonly x: number; readonly y: number },
): string | undefined {
  if (document.getSelection()?.isCollapsed === false) return undefined;
  const pressed = document.elementFromPoint(point.x, point.y);
  if (pressed === null || !chat.contains(pressed) || pressed.closest("a, button") !== null)
    return undefined;
  return findMarkAt(markedChats.get(chat)?.marks ?? [], point);
}
