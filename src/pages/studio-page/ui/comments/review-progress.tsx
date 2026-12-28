import { UnstyledButton } from "@mantine/core";
import type { CommentThread } from "#shared/comment-log.ts";
import type { CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { toShortText } from "../../../../shared/ui/file-links";

type ReviewProgressProps = {
  readonly onOpen: (id: CommentId) => void;
  /** まとめて頼んだ会話。 */
  readonly threads: readonly CommentThread[];
  readonly toTitle: (thread: CommentThread) => string;
};

/** まとめて頼んだコメントと、AI が返信した数。 */
export function ReviewProgress({ onOpen, threads, toTitle }: ReviewProgressProps) {
  const answeredCount = threads.filter((thread) => isAnswered(thread)).length;
  return (
    threads.length > 0 && (
      <details className="review-progress">
        <summary>{t("{0}件中 {1}件に AI が返信", threads.length, answeredCount)}</summary>
        <ul>
          {threads.map((thread) => (
            <li key={thread.id}>
              <UnstyledButton
                className="comment-list-item"
                onClick={() => {
                  onOpen(thread.id);
                }}
              >
                <strong>{toTitle(thread)}</strong>
                <span>{toShortText(thread.messages.at(0)?.text)}</span>
                <span className="delayed-comment-time">
                  {isAnswered(thread) ? t("返信あり") : t("返信待ち")}
                </span>
              </UnstyledButton>
            </li>
          ))}
        </ul>
      </details>
    )
  );
}

function isAnswered({ messages }: CommentThread): boolean {
  return messages.some(({ by }) => by === "ai");
}
