import type {
  CommentedText,
  QuotedText,
  QuoteSelection,
} from "../../../../shared/ui/comment-ports";
import {
  findMarkAt,
  findQuote,
  readSurroundings,
  type MarkedQuote,
  type QuoteSource,
} from "./dom-quotes";

type MarkedPage = { readonly key: string; readonly marks: readonly MarkedQuote[] };

const markedPages = new WeakMap<Document, MarkedPage>();

const toSource = (page: Document): QuoteSource => ({
  hasBreaks: false,
  isShown: (parent) => parent.closest("style, template") === null,
  root: page.body,
});

export function readHtmlSelection(frame: HTMLIFrameElement): QuoteSelection | undefined {
  const page = frame.contentDocument;
  const selection = page?.getSelection();
  if (!page || !selection || selection.rangeCount === 0) return undefined;
  const range = selection.getRangeAt(0);
  const box = [...range.getClientRects()].at(-1);
  const quote = selection.toString().replaceAll(/\s+/gu, " ").trim();
  if (box === undefined || quote === "") return undefined;
  const { x, y } = frame.getBoundingClientRect();
  return {
    ...readSurroundings(toSource(page), range, quote),
    bottom: y + box.bottom,
    quote,
    top: y + box.top,
    x: x + box.right,
  };
}

export function selectHtmlQuote(frame: HTMLIFrameElement, quoted: QuotedText): void {
  const page = readLoadedPage(frame);
  const range = page === undefined ? undefined : findQuote(toSource(page), quoted);
  range?.startContainer.parentElement?.scrollIntoView({ block: "center" });
}

/** 枠の中のページ。読み込みの途中では body がまだないことがあるので、終わるまでは undefined。 */
function readLoadedPage({ contentDocument }: HTMLIFrameElement): Document | undefined {
  return contentDocument === null || contentDocument.readyState === "loading"
    ? undefined
    : contentDocument;
}

/** 文に目印を付ける。HTML の中身は書き換えない。 */
export function markHtmlQuotes(frame: HTMLIFrameElement, comments: readonly CommentedText[]): void {
  const page = readLoadedPage(frame);
  const view = page?.defaultView;
  const key = JSON.stringify(comments);
  if (page === undefined || !view || markedPages.get(page)?.key === key) return;
  const source = toSource(page);
  const marks = comments.flatMap(({ id, ...quoted }) => {
    const range = findQuote(source, quoted);
    return range === undefined ? [] : [{ id, range }];
  });
  markedPages.set(page, { key, marks });
  view.CSS.highlights.set("commented", new view.Highlight(...marks.map(({ range }) => range)));
}

/** その位置にある目印の、会話の ID。 */
export function findHtmlCommentAt(
  frame: HTMLIFrameElement,
  point: { readonly x: number; readonly y: number },
): string | undefined {
  const page = frame.contentDocument;
  return page === null ? undefined : findMarkAt(markedPages.get(page)?.marks ?? [], point);
}
