import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import type { DelayedPlace } from "#shared/delayed-comments.ts";
import type { Comments } from "./comments";

/** 会話だけのノートで、発言の文に付けたコメントか。ほかのものは、会話そのもの。 */
export function isChatComment({ on }: { readonly on?: CommentTarget }): boolean {
  return typeof on === "object" && "quote" in on;
}

/** 会話だけのノートのコメントを、会話そのもの（talk）と、発言の文に付けたコメント（notes）に分ける。 */
export function splitChatComments(comments: Comments): {
  readonly notes: Comments;
  readonly talk: Comments;
} {
  const { deletedThreads, threads } = comments;
  const noteIds = new Set(
    [...threads, ...deletedThreads].filter((thread) => isChatComment(thread)).map(({ id }) => id),
  );
  const isNotePlace = (place: DelayedPlace) =>
    place.kind === "start" ? isChatComment(place) : noteIds.has(place.thread);
  const pick = (isNote: boolean): Comments => {
    const isPicked = ({ id }: CommentThread) => noteIds.has(id) === isNote;
    return {
      ...comments,
      delayed: comments.delayed.filter(({ place }) => isNotePlace(place) === isNote),
      deletedThreads: deletedThreads.filter((thread) => isPicked(thread)),
      threads: threads.filter((thread) => isPicked(thread)),
      unreadThreads: comments.unreadThreads.filter((thread) => isPicked(thread)),
    };
  };
  return { notes: pick(true), talk: pick(false) };
}
