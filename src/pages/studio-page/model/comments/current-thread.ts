import type { CommentThread } from "#shared/comment-log.ts";
import { isChatComment } from "./chat-comments";

/** 会話だけのノートで、今話している会話。発言に付けたコメントを除き、解決していないもののうち、最後のもの。 */
export function findCurrentThread(threads: readonly CommentThread[]): CommentThread | undefined {
  return threads.findLast((thread) => !thread.isResolved && !isChatComment(thread));
}
