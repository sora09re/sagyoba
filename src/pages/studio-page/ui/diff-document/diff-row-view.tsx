import type { ReactNode } from "react";
import { toDiffLinesTarget, type DiffRow } from "#shared/diff-lines.ts";
import type { DiffLine } from "#shared/diff-text.ts";
import type { DiffPath } from "#shared/diff-values.ts";
import { t } from "../../../../shared/lib/i18n";
import { toDiffLinesLabel } from "../../model/comments/diff-line-places";
import { CodeTokens, type CodeToken } from "../../../../shared/ui/code-tokens";
import { maxLineLength } from "./diff-code-tokens";

const marks = { added: "+", context: " ", note: "\\", removed: "-" } as const;

type DiffRowViewProps = {
  readonly canComment: boolean;
  readonly id: string;
  /** ファイルの中で、上から何番目の行か。 */
  readonly index: number;
  /** ファイルの中で、はじめの行か。Tab では、この行だけに止まる。 */
  readonly isFirst: boolean;
  readonly mark: "commented" | "open" | undefined;
  readonly path: DiffPath;
  /** この行に付いたコメントの印。 */
  readonly pins: ReactNode;
  readonly row: DiffRow;
  /** 色を付けた文字。色を付けない行は undefined。 */
  readonly tokens: readonly CodeToken[] | undefined;
};

/** 差分の1行。 */
export function DiffRowView({
  canComment,
  id,
  index,
  isFirst,
  mark,
  path,
  pins,
  row,
  tokens,
}: DiffRowViewProps) {
  if (row.kind === "heading") {
    return (
      <div className="diff-row-heading" data-row={index}>
        {row.text}
      </div>
    );
  }
  const { kind, text } = row;
  const target = toDiffLinesTarget(path, [row]);
  return (
    <div
      className="diff-row"
      data-diff-line-id={id}
      data-kind={kind}
      data-mark={mark}
      data-place={target && JSON.stringify(target)}
      data-row={index}
    >
      {canComment && target !== undefined ? (
        <button
          aria-label={t("{0}にコメントする", toDiffLinesLabel(target))}
          className="diff-row-numbers"
          tabIndex={isFirst ? 0 : -1}
          title={t("押すとコメントを書けます。引くと、続いた行を選べます。")}
          type="button"
        >
          <LineNumbers row={row} />
        </button>
      ) : (
        <span className="diff-row-numbers">
          <LineNumbers row={row} />
        </span>
      )}
      <span className="diff-row-mark">{marks[kind]}</span>
      <LineText text={text} tokens={tokens} />
      {pins !== undefined && <span className="diff-row-pins">{pins}</span>}
    </div>
  );
}

function LineNumbers({ row: { after, before } }: { readonly row: DiffLine }) {
  return (
    <>
      <span className="diff-row-number">{before}</span>
      <span className="diff-row-number">{after}</span>
    </>
  );
}

function LineText({ text, tokens }: Pick<DiffRowViewProps, "tokens"> & { readonly text: string }) {
  if (tokens !== undefined) {
    return (
      <span className="diff-row-text">
        <CodeTokens tokens={tokens} />
      </span>
    );
  }
  const restLength = text.length - maxLineLength;
  return (
    <span className="diff-row-text">
      {restLength > 0 ? text.slice(0, maxLineLength) : text}
      {restLength > 0 && (
        <em>{t("この行は長いため、残りの{0}文字を省いています。", restLength)}</em>
      )}
    </span>
  );
}
