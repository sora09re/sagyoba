/** 大文字と小文字、濁点の持ち方の違いを、同じものとして比べる。 */
export function toComparable(text: string): string {
  return text.normalize("NFC").toLowerCase();
}

/** 空白で区切った言葉。どれも含むものを探す。 */
export function toSearchWords(query: string): readonly string[] {
  return [...new Set(toComparable(query).split(/\s+/u))].filter((word) => word !== "");
}
