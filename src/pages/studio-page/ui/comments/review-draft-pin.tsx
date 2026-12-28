import { Tooltip } from "@mantine/core";
import type { DiffLinesTarget } from "#shared/diff-lines.ts";
import type { ReviewDraft } from "#shared/review-drafts.ts";
import { t } from "../../../../shared/lib/i18n";
import { toShortText } from "../../../../shared/ui/file-links";
import { toDiffLinesLabel } from "../../model/comments/diff-line-places";

type ReviewDraftPinProps = {
  readonly draft: ReviewDraft;
  readonly onOpen: (on: DiffLinesTarget) => void;
};

/** 下書きを付けた行の印。点線にして、送ったコメントと見分ける。 */
export function ReviewDraftPin({ draft: { on, text }, onOpen }: ReviewDraftPinProps) {
  return (
    <Tooltip
      multiline
      label={<span className="comment-pin-preview">{toShortText(text)}</span>}
      maw={280}
    >
      <button
        aria-label={t("{0}の下書き", toDiffLinesLabel(on))}
        className="comment-pin review-draft-pin"
        type="button"
        onClick={() => {
          onOpen(on);
        }}
      >
        {t("下書き")}
      </button>
    </Tooltip>
  );
}
