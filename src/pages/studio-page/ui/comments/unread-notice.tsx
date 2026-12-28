import type { CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, UnstyledButton } from "@mantine/core";
import { Bot, X } from "lucide-react";
import type { CommentThread } from "#shared/comment-log.ts";
import { useSwipeAway } from "../../../../shared/ui/feedback";

type UnreadNoticeProps = {
  readonly onDismiss: () => void;
  readonly onOpen: (threadId: CommentId) => void;
  readonly threads: readonly CommentThread[];
};

/** まだ見ていない AI のコメント。閉じるか開くまで出しておく。 */
export function UnreadNotice({ onDismiss, onOpen, threads }: UnreadNoticeProps) {
  const thread = threads.at(-1);
  const swipe = useSwipeAway(onDismiss);
  return (
    <output className="comment-unread" data-empty={thread === undefined} {...swipe}>
      {thread !== undefined && (
        <>
          <UnstyledButton
            className="comment-unread-open"
            onClick={() => {
              onOpen(thread.id);
            }}
          >
            <span className="comment-unread-title">
              <Bot aria-hidden="true" size={14} />
              {thread.messages.length > 1 ? t("AI から返信") : t("AI からコメント")}
              {threads.length > 1 && t("（ほか{0}件）", threads.length - 1)}
            </span>
            <span className="comment-unread-text">{thread.messages.at(-1)?.text}</span>
          </UnstyledButton>
          <ActionIcon
            aria-label={t("通知を閉じる")}
            color="gray"
            size="sm"
            variant="subtle"
            onClick={onDismiss}
          >
            <X size={14} />
          </ActionIcon>
        </>
      )}
    </output>
  );
}
