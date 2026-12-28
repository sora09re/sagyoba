import type { DiffDocument } from "@/entities/diff-document/@x/studio-file";
import type { HtmlDocument } from "@/entities/html-document/@x/studio-file";
import type { MarkdownDocument } from "@/entities/markdown/@x/studio-file";
import type { TableDocument } from "@/entities/table/@x/studio-file";

/** 箱や線ではなく、文でできているもの。 */
export type WrittenDocument = DiffDocument | HtmlDocument | MarkdownDocument | TableDocument;

export function isWrittenDocument<TDiagram extends { readonly type: string }>(
  diagram: TDiagram,
): diagram is Extract<TDiagram, WrittenDocument> {
  return ["diff", "html", "markdown", "table"].includes(diagram.type);
}

/** 文が同じかを比べる鍵。長い文をそのまま残さないよう、短い値にする。 */
export function toTextKey({ text, type }: WrittenDocument): string {
  let high = 0xdeadbeef;
  let low = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    // サロゲートの片方ずつでもよいので、1文字分の値を順に混ぜる。
    // oxlint-disable-next-line unicorn/prefer-code-point
    const code = text.charCodeAt(index);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  return `${type} ${text.length} ${(high >>> 0).toString(36)} ${(low >>> 0).toString(36)}`;
}
