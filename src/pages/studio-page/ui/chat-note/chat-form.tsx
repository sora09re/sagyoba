import type { CommentThread } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import { findSuggestedMessage } from "../../model/comments/suggested-message";
import { CommentForm } from "../comments/comment-form";
import { isTouchScreen } from "../../../../shared/ui/layout";

type ChatFormProps = {
  readonly comments: Comments;
  /** 書き足す会話。まだ話していなければ undefined。 */
  readonly thread: CommentThread | undefined;
};

/** 会話だけのノートの、書く欄。 */
export function ChatForm({ comments, thread }: ChatFormProps) {
  const threadId = thread?.id;
  return (
    <CommentForm
      aiNames={comments.aiNames}
      canSend={comments.canSend}
      isFocusedWhenShown={!isTouchScreen()}
      label={t("メッセージを書く")}
      suggestion={findSuggestedMessage(thread)}
      onSend={(text) => {
        // AI が会話を覚えているので、いつも同じ会話に書き足す。
        if (threadId === undefined) comments.start(undefined, text);
        else comments.reply(threadId, text);
      }}
      onSendLater={(text, sendAt) => {
        const place =
          threadId === undefined
            ? ({ kind: "start", on: undefined } as const)
            : ({ kind: "reply", thread: threadId } as const);
        comments.sendLater(place, text, sendAt);
      }}
    />
  );
}
