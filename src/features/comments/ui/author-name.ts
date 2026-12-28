import { t } from "@/shared/lib/i18n";
import type { CommentAuthor } from "#shared/comment-log.ts";

/** 書いた人の名前。AI は名乗った名前で出す。 */
export function toAuthorName(author: CommentAuthor): string {
  return author.by === "ai" ? (author.name ?? "AI") : t("あなた");
}
