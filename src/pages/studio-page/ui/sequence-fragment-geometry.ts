import { clamp, toExtraLinesHeight } from "./sequence-canvas-geometry";

const graphemeSegmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });

export const fragmentTabFrameInset = 10;

/** 枠の見出しの高さ。文字の行の数だけ高くする。 */
export function toFragmentTabHeight(label: string): number {
  return 30 + toExtraLinesHeight(label);
}

export function toFragmentTabWidth(label: string, fragmentWidth: number): number {
  const textWidth = Math.max(...label.split("\n").map((line) => estimateLineWidth(line)));

  return clamp(textWidth + 52, 142, fragmentWidth - fragmentTabFrameInset * 2);
}

function estimateLineWidth(line: string): number {
  let width = 0;

  for (const { segment } of graphemeSegmenter.segment(line)) {
    width += isNarrowSegment(segment) ? 7 : 12;
  }

  return width;
}

function isNarrowSegment(segment: string): boolean {
  return segment.codePointAt(0)! <= 0xff;
}
