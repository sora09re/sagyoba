import { use } from "react";
import { toDiffRows } from "#shared/diff-lines.ts";
import type { DiffFile } from "#shared/diff-text.ts";
import type { DiffMark, RowRange } from "../../model/comments/diff-line-places";
import { CommentOnLinesContext } from "./diff-comment-context";
import { DiffChunk } from "./diff-chunk";
import { readDiffTokens } from "./diff-code-tokens";
import { useLineSelection } from "./use-line-selection";

/** 一度に描く行の数。 */
const chunkSize = 100;

type DiffLinesProps = {
  readonly file: DiffFile;
  readonly fileIndex: number;
  readonly marks: readonly DiffMark[];
};

/** 行を少しずつに分け、見える所に近づいた分だけを描く。行番号を押すか引くと、コメントを書ける。 */
export function DiffLines({ file, fileIndex, marks }: DiffLinesProps) {
  const rows = toDiffRows(file);
  const tokens = readDiffTokens(file.path, rows);
  const chunks = Array.from({ length: Math.ceil(rows.length / chunkSize) }, (_, index) => ({
    rows: rows.slice(index * chunkSize, (index + 1) * chunkSize),
    start: index * chunkSize,
    tokens: tokens.slice(index * chunkSize, (index + 1) * chunkSize),
  }));
  const onStart = use(CommentOnLinesContext);
  const { handlers, selected } = useLineSelection({ onStart, path: file.path, rows });
  return (
    <div role="presentation" {...handlers}>
      {chunks.map((chunk) => {
        const { selectedFrom, selectedTo } = toSelectedPart(selected, chunk.start);
        return (
          <DiffChunk
            key={chunk.start}
            canComment={onStart !== undefined}
            fileIndex={fileIndex}
            marks={marks}
            path={file.path}
            rows={chunk.rows}
            selectedFrom={selectedFrom}
            selectedTo={selectedTo}
            start={chunk.start}
            tokens={chunk.tokens}
          />
        );
      })}
    </div>
  );
}

/** 選んでいる行のうち、まとまりの中の分。関係のないまとまりを描き直さないよう、数だけを渡す。 */
function toSelectedPart(selected: RowRange | undefined, start: number) {
  const end = start + chunkSize - 1;
  if (selected === undefined || selected.from > end || selected.to < start) {
    return { selectedFrom: undefined, selectedTo: undefined };
  }
  return { selectedFrom: Math.max(selected.from, start), selectedTo: Math.min(selected.to, end) };
}
