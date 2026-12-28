import { Button } from "@mantine/core";
import { ShieldAlert } from "lucide-react";
import { toThreadContent, type UnconfirmedThread } from "#shared/unconfirmed-thread.ts";
import { toFullText } from "../../model/comments/full-text";
import { t } from "@/shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";

/** 人のコメントに書いた記録がなく、AI に渡すのを止めている会話の、確かめるお願い。 */
export function UnconfirmedNote({
  comments: { canSend, confirm, threads: conversations },
  threads,
}: {
  readonly comments: Pick<Comments, "canSend" | "confirm" | "threads">;
  readonly threads: readonly UnconfirmedThread[];
}) {
  const shown = threads.flatMap((held) => {
    const conversation = conversations.find(({ id }) => id === held.thread);
    return conversation === undefined ? [] : [{ conversation, held }];
  });
  return (
    shown.length > 0 && (
      <section aria-label={t("AI に渡す前の確認")} className="comment-unconfirmed">
        <p>
          <ShieldAlert aria-hidden="true" size={16} />
          {t(
            "「未確認」のコメントは、この PC の Sagyoba で書いた記録がないので、AI に渡していません。もらったフォルダに、ほかの人が指示を仕込んでいることがあります。渡すと、AI はあなたの指示として動きます。",
          )}
        </p>
        <p>{t("AI に渡る全文です。画面に出ない文字も書き出しています。")}</p>
        <pre className="comment-unconfirmed-text">
          {shown.map(({ conversation }) => toFullText(conversation)).join("\n\n")}
        </pre>
        <Button
          disabled={!canSend}
          size="compact-sm"
          variant="default"
          onClick={() => {
            for (const { conversation, held } of shown)
              confirm({ ...held, content: toThreadContent(conversation) });
          }}
        >
          {t("中身を確かめたので、AI に渡す")}
        </Button>
      </section>
    )
  );
}
