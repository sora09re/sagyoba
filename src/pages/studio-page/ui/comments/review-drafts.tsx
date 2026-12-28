import { Button, Textarea } from "@mantine/core";
import { useState } from "react";
import type { ReviewDraft } from "#shared/review-drafts.ts";
import { t } from "../../../../shared/lib/i18n";
import { toShortText } from "../../../../shared/ui/file-links";
import type { Review } from "../../model/comments/review";
import { ConfirmButton } from "../../../../shared/ui/feedback";

type ReviewDraftsProps = {
  readonly canSend: boolean;
  readonly drafts: readonly ReviewDraft[];
  readonly review: Review;
  /** どの行の下書きか。1つの行の中で出すときは、なくてよい。 */
  readonly toTitle?: (draft: ReviewDraft) => string;
};

/** ためている下書き。書き直すか、消せる。 */
export function ReviewDrafts({ canSend, drafts, review, toTitle }: ReviewDraftsProps) {
  return (
    drafts.length > 0 && (
      <ul aria-label={t("レビューの下書き")} className="delayed-comments">
        {drafts.map((draft) => (
          <ReviewDraftItem
            key={draft.id}
            canSend={canSend}
            draft={draft}
            review={review}
            title={toTitle?.(draft)}
          />
        ))}
      </ul>
    )
  );
}

function ReviewDraftItem({
  canSend,
  draft,
  review,
  title,
}: Pick<ReviewDraftsProps, "canSend" | "review"> & {
  readonly draft: ReviewDraft;
  readonly title: string | undefined;
}) {
  /** 書き直している文。書き直していなければ undefined。 */
  const [written, setWritten] = useState<string>();
  const stop = () => {
    setWritten(undefined);
  };
  return (
    <li>
      <span className="delayed-comment-time">{title ?? t("下書き")}</span>
      {written === undefined ? (
        <p>{toShortText(draft.text)}</p>
      ) : (
        <Textarea
          autosize
          data-autofocus
          aria-label={t("下書きを直す")}
          maxRows={8}
          size="sm"
          value={written}
          onChange={({ currentTarget }) => {
            setWritten(currentTarget.value);
          }}
        />
      )}
      <div className="delayed-comment-buttons">
        {written === undefined ? (
          <>
            <Button
              disabled={!canSend}
              size="compact-xs"
              variant="default"
              onClick={() => {
                setWritten(draft.text);
              }}
            >
              {t("直す")}
            </Button>
            {canSend && (
              <ConfirmButton
                accessibleLabel={t("下書きを消す")}
                label={t("消す")}
                question={t("この下書きを消しますか？")}
                onConfirm={() => {
                  review.remove(draft.id);
                }}
              />
            )}
          </>
        ) : (
          <>
            <Button
              disabled={!canSend || written.trim() === ""}
              size="compact-xs"
              onClick={() => {
                review.edit(draft, written.trim());
                stop();
              }}
            >
              {t("保存")}
            </Button>
            <Button size="compact-xs" variant="default" onClick={stop}>
              {t("やめる")}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
