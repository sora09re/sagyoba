import { tokenize } from "@tanstack/highlight";

type CodeToken = { readonly className: string; readonly from: number; readonly to: number };

/** コードの、色を付ける所。知らない言語なら空。 */
export function readCodeTokens(code: string, language: string): readonly CodeToken[] {
  let offset = 0;
  return tokenize(code, { lang: language }).tokens.flatMap(({ className, value }) => {
    const from = offset;
    offset += value.length;
    return className === undefined || value === ""
      ? []
      : [{ className: `note-token-${className}`, from, to: offset }];
  });
}
