import type { ComponentProps } from "react";

/** input の size は、同じ数の cols より、およそ4文字分広い。1行の欄と同じ幅にするために足す。 */
const extraCols = 4;

/**
 * 図の上の、改行できる名前の欄。行の数（lineCount）だけ高くし、1行のときは1行の欄と同じ見た目にする。
 * 長い行は折り返さず、欄の中で横に送る。
 */
export function LabelTextarea({
  className,
  lineCount,
  size = 20,
  ...props
}: Omit<ComponentProps<"textarea">, "cols" | "rows" | "wrap"> & {
  readonly className: string;
  readonly lineCount: number;
  /** 欄の幅の文字数。input の size と同じ。 */
  readonly size?: number;
}) {
  return (
    <textarea
      {...props}
      className={`label-textarea ${className}`}
      cols={size + extraCols}
      rows={lineCount}
      wrap="off"
    />
  );
}
