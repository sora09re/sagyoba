import type { CommentMessage } from "#shared/comment-log.ts";
import { t } from "@/shared/lib/i18n";
import { toAuthorName } from "./author-name";

type LabeledPlace =
  | { readonly isResolved: boolean; readonly kind: "comment"; readonly message: CommentMessage }
  | { readonly kind: "text"; readonly lineNumber: number };

/** 文の何行目か、だれのコメントか。 */
export function toPlaceLabel(place: LabeledPlace): string {
  if (place.kind === "text") return t("{0}行目", place.lineNumber);
  const author = toAuthorName(place.message);
  return place.isResolved ? t("{0}のコメント（解決済み）", author) : t("{0}のコメント", author);
}
