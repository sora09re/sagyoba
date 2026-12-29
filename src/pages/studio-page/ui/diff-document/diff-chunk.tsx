import { use, useEffect, useRef, useState } from "react";
import type { DiffRow } from "#shared/diff-lines.ts";
import type { DiffPath } from "#shared/diff-values.ts";
import { toDiffLineId, type DiffMark } from "../../model/comments/diff-line-places";
import { CardPinsContext } from "../comments/start-comment-context";
import type { CodeToken } from "../../../../shared/ui/code-tokens";
import { DiffRowView } from "./diff-row-view";

/** 1行の高さ。diff-document.css の line-height と合わせる。折り返した行は、これより高くなる。 */
const lineHeight = 20;

type DiffChunkProps = {
  readonly canComment: boolean;
  readonly fileIndex: number;
  readonly marks: readonly DiffMark[];
  readonly path: DiffPath;
  readonly rows: readonly DiffRow[];
  /** 行番号で選んでいる途中の行の、はじめと終わり。このまとまりになければ undefined。 */
  readonly selectedFrom: number | undefined;
  readonly selectedTo: number | undefined;
  /** はじめの行が、ファイルの何行目か。 */
  readonly start: number;
  /** 行ごとの、色を付けた文字。並びは rows と同じ。 */
  readonly tokens: readonly (readonly CodeToken[] | undefined)[];
};

/** 行のまとまり。見える所に近づくか、開いたコメントがあると描く。 */
export function DiffChunk({
  canComment,
  fileIndex,
  marks,
  path,
  rows,
  selectedFrom = -1,
  selectedTo = -1,
  start,
  tokens,
}: DiffChunkProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  const renderPins = use(CardPinsContext);
  const openRow = findOpenRow(marks, start, rows.length);
  const isDrawn = isNear || openRow !== undefined;

  useEffect(() => {
    const chunk = ref.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) setIsNear(true);
      },
      { root: chunk?.closest(".diff-document-files"), rootMargin: "1000px 0px" },
    );
    if (chunk !== null && !isNear) observer.observe(chunk);
    return () => {
      observer.disconnect();
    };
  }, [isNear]);

  useEffect(() => {
    if (openRow !== undefined) showRow(ref.current?.children[openRow]);
  }, [openRow]);

  const height = rows.length * lineHeight;
  return (
    <div
      ref={ref}
      className="diff-chunk"
      style={isDrawn ? { containIntrinsicBlockSize: `auto ${height}px` } : { height }}
    >
      {isDrawn &&
        rows.map((row, offset) => {
          const index = start + offset;
          const id = toDiffLineId(fileIndex, index);
          return (
            <DiffRowView
              key={id}
              canComment={canComment}
              id={id}
              index={index}
              isFirst={index === 1}
              mark={index >= selectedFrom && index <= selectedTo ? "open" : toRowMark(index, marks)}
              path={path}
              pins={renderPins?.(id)}
              row={row}
              tokens={tokens[offset]}
            />
          );
        })}
    </div>
  );
}

/** 開いているコメントの最後の行が、このまとまりの何番目か。なければ undefined。 */
function findOpenRow(
  marks: readonly DiffMark[],
  start: number,
  length: number,
): number | undefined {
  const last = marks.find(({ isOpen }) => isOpen)?.to ?? -1;
  return last >= start && last < start + length ? last - start : undefined;
}

function toRowMark(index: number, marks: readonly DiffMark[]): "commented" | "open" | undefined {
  const found = marks.filter(({ from, to }) => index >= from && index <= to);
  if (found.some(({ isOpen }) => isOpen)) return "open";
  return found.length > 0 ? "commented" : undefined;
}

/** 行が見えていなければ、真ん中に出す。 */
function showRow(row: Element | undefined): void {
  const files = row?.closest(".diff-document-files");
  if (row === undefined || !files) return;
  const view = files.getBoundingClientRect();
  const { bottom, top } = row.getBoundingClientRect();
  // 上には、ファイルの名前の行が残っている。
  if (top >= view.top + 36 && bottom <= view.bottom) return;
  row.scrollIntoView({ behavior: "instant", block: "center" });
}
