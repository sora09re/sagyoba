import { t } from "@/shared/lib/i18n";
import type { CommentMessage } from "#shared/comment-log.ts";
import type { AiName } from "#shared/values.ts";
import { CommentAuthorIcon } from "@/shared/ui/feedback";
import { toUpdatedAtLabel } from "@/shared/lib/storage";
import { AnswerSteps } from "./answer-steps";
import { toAuthorName } from "./author-name";
import { CommentMessageActions } from "./comment-message-actions";
import { CommentText } from "./comment-text";
import { DeleteReplyButton } from "./delete-reply-button";

type CommentMessageViewProps = {
  readonly aiNames: readonly AiName[];
  readonly canSend: boolean;
  /** この PC で書いた記録がなく、AI に渡していない。 */
  readonly isUnconfirmed: boolean;
  readonly message: CommentMessage;
  readonly onDelete: (() => void) | undefined;
  readonly onReact: (emoji: string, isAdded: boolean) => void;
};

/** 会話の中の1件。 */
export function CommentMessageView({
  aiNames,
  canSend,
  isUnconfirmed,
  message,
  onDelete,
  onReact,
}: CommentMessageViewProps) {
  const { at, by, steps, text } = message;
  return (
    <li className="comment-message" data-by={by}>
      <div className="comment-message-author">
        <CommentAuthorIcon by={by} />
        <strong>{toAuthorName(message)}</strong>
        {at !== undefined && <time dateTime={at}>{toUpdatedAtLabel(at)}</time>}
        {message.by === "user" && !isUnconfirmed && <ReadMark isRead={message.isReadByAi} />}
        {isUnconfirmed && <span className="comment-unconfirmed-mark">{t("未確認")}</span>}
        {onDelete !== undefined && <DeleteReplyButton text={text} onClick={onDelete} />}
      </div>
      <CommentText aiNames={aiNames} text={text} />
      {steps !== undefined && <AnswerSteps steps={steps} />}
      <CommentMessageActions canSend={canSend} message={message} onReact={onReact} />
    </li>
  );
}

/** あなたのコメントを、AI が読んだか。 */
export function ReadMark({ isRead }: { readonly isRead: boolean }) {
  return (
    <span
      className="comment-read"
      data-read={isRead}
      title={isRead ? t("AI が読みました") : t("AI はまだ読んでいません")}
    >
      {isRead ? t("既読") : t("未読")}
    </span>
  );
}
