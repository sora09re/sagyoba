import { CommentTargetSchema } from "#shared/comment-line-schemas.ts";
import type { DelayedPlace } from "#shared/delayed-comments.ts";

/** 後で送るコメントの置き場所が同じか。 */
export function isSamePlace(one: DelayedPlace, other: DelayedPlace): boolean {
  if (one.kind === "reply") return other.kind === "reply" && one.thread === other.thread;
  return other.kind === "start" && toKey(one.on) === toKey(other.on);
}

/** 読み取ると、中身の順番がそろう。 */
const toKey = (on: unknown) => JSON.stringify(CommentTargetSchema.parse(on));
