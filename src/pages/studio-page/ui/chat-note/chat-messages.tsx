import type { CommentThread } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import { findCurrentThread } from "../../model/comments/current-thread";
import { CommentMessages } from "../comments/comment-messages";
import { ThreadProgress } from "../comments/comment-thread";
import { DelayedComments } from "../comments/delayed-comments";
import { EmptyMessage } from "../../../../shared/ui/app-character";

/** 会話だけのノートの、これまでの発言。 */
export function ChatMessages({ comments }: { readonly comments: Comments }) {
  const { threads } = comments;
  const current = findCurrentThread(threads);
  return (
    <div className="chat-note-messages">
      <div className="chat-note-column">
        {threads.length === 0 && (
          <EmptyMessage>{t("ここに書くと、接続中の AI が返信します。")}</EmptyMessage>
        )}
        <CommentMessages
          comments={comments}
          findFirstIndex={() => findFirstIndex(comments)}
          messages={threads.flatMap(({ messages }) => messages)}
          threadIds={threads.map(({ id }) => id)}
        />
        {current !== undefined && <ThreadProgress comments={comments} thread={current} />}
        <DelayedComments comments={comments.delayed} onChange={comments.changeDelayed} />
      </div>
    </div>
  );
}

/** はじめに見せる発言。まだ見ていない返事がある会話か、最後の会話から決める。 */
function findFirstIndex({ findFirstToRead, threads, unreadThreads }: Comments): number {
  const target: CommentThread | undefined = unreadThreads[0] ?? threads.at(-1);
  if (target === undefined) return 0;
  const before = threads.slice(
    0,
    threads.findIndex(({ id }) => id === target.id),
  );
  return before.reduce((count, { messages }) => count + messages.length, findFirstToRead(target));
}
