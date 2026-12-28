import type { CommentThread } from "#shared/comment-log.ts";
import { showInvisible } from "#shared/show-invisible.ts";
import { t } from "@/shared/lib/i18n";

/** AI に渡る会話の全部。画面では省く、コメントを付けた所の前後の文や、リンクの行き先も出す。 */
export function toFullText({ messages, on }: Pick<CommentThread, "messages" | "on">): string {
  const place =
    on === undefined ? [] : [t("コメントの対象: {0}", JSON.stringify(on, undefined, 2))];
  const lines = messages.map(({ by, text }) => `${by === "user" ? "user" : "AI"}: ${text}`);
  return showInvisible([...place, ...lines].join("\n"));
}
