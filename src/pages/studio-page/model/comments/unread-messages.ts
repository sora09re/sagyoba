import type { CommentMessage } from "#shared/comment-log.ts";
import type { CommentId, SyncedFileName } from "#shared/values.ts";
import type { CommentLogs } from "../file-sync/comment-log-store";
import { isChatComment } from "./chat-comments";
import { readCommentLog } from "./read-comment-log";
import { isUnread, toSeenKey } from "./seen-messages";

export type UnreadMessage = {
  readonly fileName: SyncedFileName;
  /** 会話だけのノートの、発言に付けたコメントへの返事か。 */
  readonly isChatComment: boolean;
  /** 同じ返事を2回知らせないための目印。 */
  readonly key: string;
  readonly message: CommentMessage;
  readonly threadId: CommentId;
  /** 会話の中で分かる、最後の時刻。AI は時刻を書かないことがある。 */
  readonly time: string | undefined;
};

/** すべてのファイルの、まだ見ていない AI の返事。新しい順に並べる。 */
export function toUnreadMessages(
  logs: CommentLogs,
  seenMessages: ReadonlySet<string>,
): readonly UnreadMessage[] {
  return [...logs]
    .flatMap(([fileName, text]) =>
      readCommentLog(fileName, text)
        .threads.filter((thread) => isUnread(seenMessages, fileName, thread))
        .flatMap((thread): readonly UnreadMessage[] => {
          const message = thread.messages.at(-1);
          if (message === undefined) return [];
          const time = thread.messages.findLast(({ at }) => at !== undefined)?.at;
          return [
            {
              fileName,
              isChatComment: isChatComment(thread),
              key: toSeenKey(fileName, thread),
              message,
              threadId: thread.id,
              time,
            },
          ];
        }),
    )
    .toSorted((left, right) => toMilliseconds(right.time) - toMilliseconds(left.time));
}

function toMilliseconds(time: string | undefined): number {
  const milliseconds = Date.parse(time ?? "");
  return Number.isNaN(milliseconds) ? 0 : milliseconds;
}
