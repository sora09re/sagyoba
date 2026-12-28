import { useRef, useState } from "react";
import type { CommentMessage } from "#shared/comment-log.ts";
import type { CommentId } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import { CommentMessageView } from "./comment-message";
import { DeletedComment } from "./deleted-comment";
import { UnconfirmedNote } from "./unconfirmed-note";
import { useMessageScroll } from "./use-message-scroll";

type CommentMessagesProps = {
  readonly comments: Comments;
  /** はじめに見せる発言の番号を決める。 */
  readonly findFirstIndex: () => number;
  readonly messages: readonly CommentMessage[];
  /** 会話の ID。はじめのコメントと同じ ID で、消すと会話ごと消えるので、1件だけでは消せない。 */
  readonly threadIds: readonly CommentId[];
};

/** 会話の発言を、古いものから並べる。 */
export function CommentMessages({
  comments,
  findFirstIndex,
  messages,
  threadIds,
}: CommentMessagesProps) {
  const messagesRef = useRef<HTMLOListElement>(null);
  // 開くと見たことになるので、どこから読むかは、開いたときに決めておく。
  const [firstIndex] = useState(findFirstIndex);
  useMessageScroll(messagesRef, firstIndex);
  const [deletedReplyId, setDeletedReplyId] = useState<CommentId | undefined>();
  const held = comments.unconfirmed.filter(({ thread }) => threadIds.includes(thread));
  const unconfirmedIds = new Set(held.flatMap((thread) => thread.messages));
  return (
    <>
      <ol ref={messagesRef} className="comment-messages">
        {messages.map((message) => (
          <CommentMessageView
            key={message.id}
            aiNames={comments.knownAiNames}
            canSend={comments.canSend}
            isUnconfirmed={unconfirmedIds.has(message.id)}
            message={message}
            onReact={(emoji, isAdded) => {
              comments.setReaction(message.id, emoji, isAdded);
            }}
            onDelete={
              threadIds.includes(message.id) || !comments.canSend
                ? undefined
                : () => {
                    comments.setDeleted(message.id, true);
                    setDeletedReplyId(message.id);
                  }
            }
          />
        ))}
      </ol>
      <UnconfirmedNote comments={comments} threads={held} />
      {deletedReplyId !== undefined && (
        <DeletedComment
          canSend={comments.canSend}
          label={t("返信を削除しました。")}
          onRestore={() => {
            comments.setDeleted(deletedReplyId, false);
            setDeletedReplyId(undefined);
          }}
        />
      )}
    </>
  );
}
