import type { ComponentProps } from "react";

/** input の size は、同じ数の cols より、およそ4文字分広い。1行の欄と同じ幅にするために足す。 */
const extraCols = 4;

export function LabelTextarea({
  className,
  lineCount,
  size = 20,
  ...props
}: Omit<ComponentProps<"textarea">, "cols" | "rows" | "wrap"> & {
  readonly className: string;
  readonly lineCount: number;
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
