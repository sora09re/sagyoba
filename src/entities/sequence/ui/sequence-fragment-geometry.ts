import { clamp } from "./sequence-canvas-geometry";

const graphemeSegmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });

export const fragmentTabFrameInset = 10;

export function toFragmentTabWidth(label: string, fragmentWidth: number): number {
  let textWidth = 0;

  for (const { segment } of graphemeSegmenter.segment(label)) {
    textWidth += isNarrowSegment(segment) ? 7 : 12;
  }

  return clamp(textWidth + 52, 142, fragmentWidth - fragmentTabFrameInset * 2);
}

function isNarrowSegment(segment: string): boolean {
  return segment.codePointAt(0)! <= 0xff;
}
