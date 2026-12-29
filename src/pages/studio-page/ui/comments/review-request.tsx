import { Button, NativeSelect, Text, Textarea } from "@mantine/core";
import { useState } from "react";
import type { ReviewDraft } from "#shared/review-drafts.ts";
import type { CommentId } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import type { Review } from "../../model/comments/review";
import { ConnectAiNote } from "./connect-ai-note";
import { ReviewDrafts } from "./review-drafts";

type ReviewRequestProps = {
  readonly comments: Pick<Comments, "ais" | "canSend">;
  readonly onSent: (id: CommentId) => void;
  readonly review: Review;
  readonly toTitle: (draft: ReviewDraft) => string;
};

/** ためた下書きを見直して、1つの AI にまとめて頼む。 */
export function ReviewRequest({
  comments: { ais, canSend },
  onSent,
  review,
  toTitle,
}: ReviewRequestProps) {
  const [message, setMessage] = useState("");
  const [chosen, setChosen] = useState<string>();
  const { drafts } = review;
  const choices = ais.flatMap(({ name, state }) => (name === undefined ? [] : [{ name, state }]));
  // 選んだ AI がいなくなったら、待っている AI を選び直す。
  const aiName =
    choices.find(({ name }) => name === chosen)?.name ??
    (choices.find(({ state }) => state === "waiting") ?? choices.at(0))?.name;

  if (drafts.length === 0) {
    return <p className="comment-list-empty">{t("下書きはありません。")}</p>;
  }
  return (
    <div className="review-request">
      <ReviewDrafts canSend={canSend} drafts={drafts} review={review} toTitle={toTitle} />
      <Textarea
        autosize
        label={t("全体への一言（任意）")}
        maxRows={8}
        size="sm"
        value={message}
        onChange={({ currentTarget }) => {
          setMessage(currentTarget.value);
        }}
      />
      <ConnectAiNote />
      {aiName !== undefined && (
        <NativeSelect
          data={choices.map(({ name, state }) => ({
            label: state === "waiting" ? t("{0}（待っています）", name) : t("{0}（対応中）", name),
            value: name,
          }))}
          label={t("任せる AI")}
          size="sm"
          value={aiName}
          onChange={({ currentTarget }) => {
            setChosen(currentTarget.value);
          }}
        />
      )}
      <Text c="dimmed" size="xs">
        {t(
          "AI は、PR のブランチとは別の作業フォルダで直し、コミットまで行うように頼まれます。プッシュは頼みません。",
        )}
      </Text>
      <Button
        disabled={!canSend}
        size="sm"
        onClick={() => {
          onSent(review.send(message, aiName));
        }}
      >
        {t("{0}件をまとめて頼む", drafts.length)}
      </Button>
    </div>
  );
}
