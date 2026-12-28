import type { ImageContent, ImageName } from "#shared/values.ts";

/** 一度に出す文字の数。多すぎると、画面が重くなる。 */
const maxPreviewLength = 100_000;

type FilePreview = { readonly isCut: boolean; readonly text: string };

/** 添えたファイルの、画面に出す文。文字のファイルでなければ undefined。 */
export function toPreviewText(name: ImageName, content: ImageContent): FilePreview | undefined {
  if (name.endsWith(".pdf")) return undefined;
  const text = decode(toBytes(content));
  return { isCut: text.length > maxPreviewLength, text: text.slice(0, maxPreviewLength) };
}

/** 種類を PDF に決めておくので、中身が HTML でも、ブラウザはページとして動かさない。 */
export function toPdf(content: ImageContent): Blob {
  return new Blob([toBytes(content)], { type: "application/pdf" });
}

function toBytes(content: ImageContent): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(content), (character) => character.codePointAt(0) ?? 0);
}

/** UTF-8 でなければ、日本語の Excel が書き出す CSV とみなして、Shift_JIS で読む。 */
function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("shift_jis").decode(bytes);
  }
}
