import { t } from "../../../../shared/lib/i18n";
import type { CommentTarget } from "#shared/comment-log.ts";
import {
  CommentIdSchema,
  CommentLinesSchema,
  type CommentId,
  type CommentLines,
} from "#shared/values.ts";

/** 新しい会話の行。 */
export function toThreadLine(id: CommentId, on: CommentTarget, text: string): CommentLines {
  return toLine({ id, on, text });
}

export function toReplyLine(threadId: CommentId, text: string): CommentLines {
  return toLine({ reply: threadId, text });
}

export function toResolveLine(threadId: CommentId, isResolved: boolean): CommentLines {
  return toLine(isResolved ? { resolve: threadId } : { reopen: threadId });
}

/** リアクションを付ける行と、取り消す行。 */
export function toReactionLine(
  messageId: CommentId,
  emoji: string,
  isAdded: boolean,
): CommentLines {
  return toLine(isAdded ? { emoji, react: messageId } : { emoji, unreact: messageId });
}

/** 会話かコメントを消す行と、元に戻す行。前の行は書き換えない。 */
export function toDeleteLine(id: CommentId, isDeleted: boolean): CommentLines {
  return toLine(isDeleted ? { delete: id } : { restore: id });
}

function toLine(record: Readonly<Record<string, unknown>>): CommentLines {
  const line = JSON.stringify({ at: new Date().toISOString(), by: "user", ...record });
  return CommentLinesSchema.parse(`${line}\n`);
}

/** AI が書き写しやすい、短い ID。 */
export function createThreadId(): CommentId {
  const letters = [...crypto.getRandomValues(new Uint8Array(6))].map((value) =>
    (value % 36).toString(36),
  );
  return CommentIdSchema.parse(`c-${letters.join("")}`);
}

/** 途中で止まった AI に、再開を頼む言葉。 */
export function toResumeLine(threadId: CommentId): CommentLines {
  return toReplyLine(threadId, t("続きから再開してください"));
}
