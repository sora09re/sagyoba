/**
 * シーケンス図キャンバスの文字の幅を測る。
 * ブラウザでは Canvas で実際の幅を測り、測れない環境（単体テスト）では文字の種類から見積もる。
 */
export type SequenceTextKind = "message" | "note" | "participant";

const fontSizeByKind = {
  message: 13,
  note: 12,
  participant: 13,
} as const satisfies Record<SequenceTextKind, number>;

const graphemeSegmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });
const wordSegmenter = new Intl.Segmenter("ja", { granularity: "word" });

let measureContext: CanvasRenderingContext2D | false | undefined;

/** 文字の幅。改行があるときは、いちばん長い行の幅。 */
export function measureSequenceText(text: string, kind: SequenceTextKind): number {
  return Math.max(...text.split("\n").map((line) => measureLine(line, kind)));
}

function measureLine(text: string, kind: SequenceTextKind): number {
  const context = getMeasureContext();

  if (context === false) {
    return estimateTextWidth(text, fontSizeByKind[kind]);
  }

  context.font = `700 ${fontSizeByKind[kind]}px ${readFontFamily()}`;

  return Math.ceil(context.measureText(text).width);
}

/** 改行で行を分け、幅に収まるように、語の切れ目（語が長すぎるときは文字の切れ目）で折り返す。 */
export function wrapSequenceText(
  text: string,
  maxWidth: number,
  kind: SequenceTextKind,
): readonly string[] {
  return text.split("\n").flatMap((line) => wrapLine(line, maxWidth, kind));
}

function wrapLine(text: string, maxWidth: number, kind: SequenceTextKind): readonly string[] {
  const lines: string[] = [];
  let currentLine = "";

  for (const { segment } of wordSegmenter.segment(text)) {
    for (const piece of splitLongSegment(segment, maxWidth, kind)) {
      const candidate = currentLine + piece;

      if (currentLine !== "" && measureSequenceText(candidate.trimEnd(), kind) > maxWidth) {
        lines.push(currentLine.trimEnd());
        currentLine = piece.trimStart();
      } else {
        currentLine = candidate;
      }
    }
  }

  lines.push(currentLine.trimEnd());

  return lines;
}

function splitLongSegment(
  segment: string,
  maxWidth: number,
  kind: SequenceTextKind,
): readonly string[] {
  if (measureSequenceText(segment, kind) <= maxWidth) {
    return [segment];
  }

  return [...graphemeSegmenter.segment(segment)].map((grapheme) => grapheme.segment);
}

function getMeasureContext(): CanvasRenderingContext2D | false {
  measureContext ??=
    typeof document === "undefined"
      ? false
      : (document.createElement("canvas").getContext("2d") ?? false);

  return measureContext;
}

function readFontFamily(): string {
  return getComputedStyle(document.body).fontFamily || "sans-serif";
}

function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;

  for (const { segment } of graphemeSegmenter.segment(text)) {
    width += segment.codePointAt(0)! <= 0xff ? fontSize * 0.6 : fontSize;
  }

  return Math.ceil(width);
}
