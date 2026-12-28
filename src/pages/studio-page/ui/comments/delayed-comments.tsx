import { Button } from "@mantine/core";
import type { DelayedComment, DelayedCommentChange } from "#shared/delayed-comments.ts";
import { t } from "../../../../shared/lib/i18n";
import { toShortText } from "../../../../shared/ui/file-links";
import { toUpcomingLabel } from "../../../../shared/lib/storage";
import { ConfirmButton } from "../../../../shared/ui/feedback";
import "./comments.css";

type DelayedCommentsProps = {
  readonly comments: readonly DelayedComment[];
  readonly onChange: (change: DelayedCommentChange) => void;
  /** どのファイルのコメントか。1つのファイルの中で出すときは、なくてよい。 */
  readonly toTitle?: (comment: DelayedComment) => string;
};

/** 時刻が来るのを待っているコメント。 */
export function DelayedComments({ comments, onChange, toTitle }: DelayedCommentsProps) {
  return (
    comments.length > 0 && (
      <ul aria-label={t("送信予定のコメント")} className="delayed-comments">
        {comments.map((comment) => (
          <li key={comment.id}>
            <span className="delayed-comment-time">{toTimeLabel(comment)}</span>
            {toTitle !== undefined && <strong>{toTitle(comment)}</strong>}
            <p>{toShortText(comment.text)}</p>
            <div className="delayed-comment-buttons">
              <Button
                size="compact-xs"
                variant="default"
                onClick={() => {
                  onChange({ action: "send", id: comment.id });
                }}
              >
                {t("今すぐ送る")}
              </Button>
              <ConfirmButton
                accessibleLabel={t("送信を取り消す")}
                label={t("取り消す")}
                question={t("取り消すと、このコメントは削除されます。取り消しますか？")}
                onConfirm={() => {
                  onChange({ action: "cancel", id: comment.id });
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    )
  );
}

/** 送る時刻を過ぎても残っていれば、送れなかったもの。確かめる間隔より長く待ってから、そう伝える。 */
const overdueMilliseconds = 60_000;

function toTimeLabel({ sendAt }: DelayedComment, now = Date.now()): string {
  return now - Date.parse(sendAt) > overdueMilliseconds
    ? t("ファイルか会話が削除されているため、送信できません。元に戻すと送信されます。")
    : t("{0} に送信", toUpcomingLabel(sendAt));
}
