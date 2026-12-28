import { CommentIdSchema, type CommentId } from "#shared/values.ts";
import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import { QuotedTextSchema } from "#shared/comment-line-schemas.ts";
import { findChatCommentAt, markChatQuotes, readChatSelection, showChatQuote } from "./chat-quotes";
import type {
  CommentedText,
  QuotedText,
  QuoteSelection,
  ShownSelection,
} from "@/shared/ui/comment-ports";
import { readDiffSelection } from "@/entities/diff-document";
import {
  findHtmlCommentAt,
  markHtmlQuotes,
  readHtmlSelection,
  selectHtmlQuote,
} from "@/entities/html-document";
import { isTouchScreen } from "@/shared/ui/layout";
import {
  isNoteFocused,
  markNoteQuotes,
  readNoteSelection,
  selectNoteQuote,
} from "@/entities/markdown";

/** ノートか HTML か会話で選んでいる文か、差分で選んでいる行。選んでいなければ undefined。 */
export function readQuote(surface: HTMLElement | null): CommentTarget {
  const { diff } = findSources(surface);
  return diff === undefined
    ? QuotedTextSchema.safeParse(readSelection(surface)).data
    : readDiffSelection(diff)?.on;
}

/** 選んだ文のそばにボタンを出す位置。見えていなければ undefined。 */
export function readShownSelection(surface: HTMLElement): ShownSelection | undefined {
  const { chat, diff, editor, frame } = findSources(surface);
  if (diff !== undefined) return keepShown(diff, readDiffSelection(diff));
  if (editor !== undefined && !isNoteFocused(editor)) return undefined;
  return keepShown(chat ?? editor ?? frame, toShownSelection(readSelection(surface)));
}

/** 中身の見えている所に、選んだ所が出ているときだけ返す。 */
function keepShown(
  source: HTMLElement | undefined,
  selection: ShownSelection | undefined,
): ShownSelection | undefined {
  if (source === undefined || selection === undefined) return undefined;
  const { bottom, top } = source.getBoundingClientRect();
  return selection.bottom > top && selection.top < bottom ? selection : undefined;
}

function toShownSelection(selection: QuoteSelection | undefined): ShownSelection | undefined {
  return (
    selection && {
      ...selection,
      isCommentedBy: (on) =>
        typeof on === "object" &&
        "quote" in on &&
        on.quote === selection.quote &&
        selection.isAt(on),
    }
  );
}

/** コメントを付けた文を見せる。 */
export function showQuote(surface: HTMLElement | null, quoted: QuotedText): void {
  const { chat, editor, frame } = findSources(surface);
  if (chat !== undefined) showChatQuote(chat, quoted);
  if (editor !== undefined) selectNoteQuote(editor, quoted);
  if (frame !== undefined) selectHtmlQuote(frame, quoted);
}

/** 解決していないコメントと、書きかけのコメントの付いた文に、目印を付ける。 */
export function markQuotes(
  surface: HTMLElement | null,
  threads: readonly CommentThread[],
  draft?: QuotedText,
): void {
  const { chat, editor, frame } = findSources(surface);
  const saved = threads.flatMap(({ id, isResolved, on }): readonly CommentedText[] =>
    !isResolved && typeof on === "object" && "quote" in on ? [{ ...on, id }] : [],
  );
  const comments = draft === undefined ? saved : [...saved, { ...draft, id: undefined }];
  if (chat !== undefined) markChatQuotes(chat, comments);
  if (editor !== undefined) markNoteQuotes(editor, comments);
  if (frame !== undefined) markHtmlQuotes(frame, comments);
}

/** ノートか会話で押した所のコメント。 */
export function findPressedText(
  surface: HTMLElement,
  target: Element,
  point: { readonly x: number; readonly y: number },
): CommentId | undefined {
  const { chat } = findSources(surface);
  return chat === undefined
    ? findPressedNoteComment(target)
    : toCommentId(findChatCommentAt(chat, point));
}

/** 指で使う画面では、文を押すと書けるよう、後ろの印だけで開く。 */
function findPressedNoteComment(target: Element): CommentId | undefined {
  const pressed = target.closest<HTMLElement>("[data-comment-id]");
  const isText = pressed?.classList.contains("note-commented") === true;
  return isText && isTouchScreen() ? undefined : toCommentId(pressed?.dataset.commentId);
}

/** HTML の中で押した所のコメント。 */
export function findPressedComment(
  surface: HTMLElement,
  point: { readonly x: number; readonly y: number },
): CommentId | undefined {
  const { frame } = findSources(surface);
  return toCommentId(frame && findHtmlCommentAt(frame, point));
}

/** 目印に書いた ID を読む。 */
function toCommentId(id: string | undefined): CommentId | undefined {
  return CommentIdSchema.safeParse(id).data;
}

function readSelection(surface: HTMLElement | null): QuoteSelection | undefined {
  const { chat, editor, frame } = findSources(surface);
  if (chat !== undefined) return readChatSelection(chat);
  if (editor !== undefined) return readNoteSelection(editor);
  return frame === undefined ? undefined : readHtmlSelection(frame);
}

function findSources(surface: HTMLElement | null) {
  const find = (selector: string) => surface?.querySelector<HTMLElement>(selector) ?? undefined;
  return {
    chat: find(".chat-note-messages"),
    diff: find(".diff-document-files"),
    editor: find(".cm-editor"),
    frame: surface?.querySelector<HTMLIFrameElement>(".html-document iframe") ?? undefined,
  };
}
