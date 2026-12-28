import type { DiffLinesTarget } from "#shared/diff-lines.ts";
import type { ReviewDraft } from "#shared/review-drafts.ts";
import { CommentTextSchema, type CommentId, type SyncedFileName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { sendReviewDraftChange } from "../../../../shared/api";
import { createThreadId } from "./comment-lines";

/** 差分にためている、レビューの下書き。 */
export type Review = {
  readonly add: (on: DiffLinesTarget, text: string) => void;
  /** 書いた順。 */
  readonly drafts: readonly ReviewDraft[];
  readonly edit: (draft: ReviewDraft, text: string) => void;
  readonly remove: (id: CommentId) => void;
  /** 全部を1つの依頼として頼む。aiName がなければ、待っている AI に任せる。頼んだ会話の ID を返す。 */
  readonly send: (message: string, aiName: string | undefined) => CommentId;
};

export function toReview(name: SyncedFileName, all: readonly ReviewDraft[]): Review {
  const drafts = all.filter((draft) => draft.name === name);
  return {
    add: (on, text) => {
      put({ id: createThreadId(), name, on, text: CommentTextSchema.parse(text) });
    },
    drafts,
    edit: (draft, text) => {
      put({ ...draft, text: CommentTextSchema.parse(text) });
    },
    remove: (id) => {
      sendReviewDraftChange({ action: "remove", id });
    },
    send: (message, aiName) => {
      const id = createThreadId();
      sendReviewDraftChange({
        action: "send",
        drafts: drafts.map((draft) => draft.id),
        id,
        name,
        text: toRequestText(message, aiName),
      });
      return id;
    },
  };
}

function put(draft: ReviewDraft): void {
  sendReviewDraftChange({ action: "put", draft });
}

function toRequestText(message: string, aiName: string | undefined) {
  const text =
    message.trim() === "" ? t("レビューのコメントに、まとめて対応してください。") : message.trim();
  return CommentTextSchema.parse(aiName === undefined ? text : `@${aiName} ${text}`);
}
