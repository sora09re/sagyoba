import { textLineHeight } from "./sequence-canvas-geometry";

/** SVG の text の中に、1行ずつ文字を置く。SVG の文字は改行しないため。y は1行目の文字の下端。 */
export function SequenceTextLines({
  lines,
  x,
  y,
}: {
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
}) {
  return lines.map((line, index) => (
    <tspan key={`${String(index)}:${line}`} x={x} y={y + index * textLineHeight}>
      {line}
    </tspan>
  ));
}
