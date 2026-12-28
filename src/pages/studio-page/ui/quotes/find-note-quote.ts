import type { QuotedText } from "../../../../shared/ui/comment-ports";
import { findPlace } from "./quote-places";

/** ToDo の四角。チェックを付けても外しても、同じ文として扱う。長さは変わらない。 */
const ignoreChecks = (text: string): string => text.replaceAll(/\[[xX]\]/gu, "[ ]");

/** コメントを付けた文の、ノートの中での始まり。なければ -1。 */
export function findNoteQuote(
  text: string,
  { after = "", before = "", quote }: QuotedText,
): number {
  const wanted = {
    after: ignoreChecks(after),
    before: ignoreChecks(before),
    quote: ignoreChecks(quote),
  };
  return findPlace(ignoreChecks(text), wanted, (place) => text.startsWith(quote, place));
}
