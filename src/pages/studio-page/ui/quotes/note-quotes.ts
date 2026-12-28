import { EditorView } from "@codemirror/view";
import type {
  CommentedText,
  QuotedText,
  QuoteSelection,
} from "../../../../shared/ui/comment-ports";
import { findNoteQuote } from "./find-note-quote";
import { isTouchScreen } from "../../../../shared/ui/layout";
import { showCommentedText } from "./note-marks";
import { toSurroundings } from "./quote-places";

/** 文の終わりが画面の外にあるときの位置。 */
const outside = { bottom: -1, right: -1, top: -1 };

/** ノートで選んでいる文。 */
export function readNoteSelection(editor: HTMLElement): QuoteSelection | undefined {
  const view = EditorView.findFromDOM(editor);
  if (view === null) return undefined;
  const { from, to } = view.state.selection.main;
  const text = view.state.sliceDoc();
  const selected = text.slice(from, to);
  const quote = selected.trim();
  if (quote === "") return undefined;
  const start = from + selected.indexOf(quote);
  const isAt = (quoted: QuotedText) => findNoteQuote(text, quoted) === start;
  const surroundings = toSurroundings(
    text.slice(0, start),
    text.slice(start + quote.length),
    (found) => isAt({ ...found, quote }),
  );
  const { bottom, right, top } =
    findCellInput(editor)?.getBoundingClientRect() ?? view.coordsAtPos(to, -1) ?? outside;
  return { ...surroundings, bottom, isAt, quote, top, x: right };
}

export function isNoteFocused(editor: HTMLElement): boolean {
  return EditorView.findFromDOM(editor)?.hasFocus === true || findCellInput(editor) !== undefined;
}

/** 書いている表のセル。選んだ所は、ノートの選択に写してある。 */
function findCellInput(editor: HTMLElement): Element | undefined {
  return editor.querySelector(".note-cell-input > textarea:focus") ?? undefined;
}

export function selectNoteQuote(editor: HTMLElement, quoted: QuotedText): void {
  const view = EditorView.findFromDOM(editor);
  if (view === null) return;
  const start = findNoteQuote(view.state.sliceDoc(), quoted);
  if (start === -1) return;
  // 指で使う画面では、会話を読みたいだけのときにキーボードを出さない。
  if (!isTouchScreen()) view.focus();
  view.dispatch({
    scrollIntoView: true,
    selection: { anchor: start, head: start + quoted.quote.length },
  });
}

export function markNoteQuotes(editor: HTMLElement, comments: readonly CommentedText[]): void {
  const view = EditorView.findFromDOM(editor);
  if (view !== null) showCommentedText(view, comments);
}
