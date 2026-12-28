import { toDiffRows } from "#shared/diff-lines.ts";
import { readDiffDocument } from "../../../../entities/studio-file";
import { t } from "../../../../shared/lib/i18n";
import { CommentAuthorIcon } from "../comments/comment-message";
import { readDiffTokens } from "./diff-code-tokens";
import { DiffRowView } from "./diff-row-view";
import "./diff-document.css";

/** 「新規作成」に出す、コメントの付いた差分の見本。 */
export function DiffSample({ text }: { readonly text: string }) {
  const [file] = readDiffDocument({
    createdAt: "",
    id: "diff-sample",
    text,
    title: "",
    type: "diff",
    updatedAt: "",
  });
  const allRows = toDiffRows(file);
  const tokens = readDiffTokens(file.path, allRows);
  // 見本では、塊の始まりの行（@@）を出さない。
  const rows = allRows
    .map((row, index) => ({ row, tokens: tokens[index] }))
    .filter(({ row }) => row.kind !== "heading");
  return (
    <div aria-hidden="true" className="diff-sample">
      <div className="diff-chunk">
        {rows.map(({ row, tokens: rowTokens }, index) => (
          <DiffRowView
            key={`${row.kind}:${row.text}`}
            canComment={false}
            id={`sample-${index}`}
            index={index}
            isFirst={false}
            mark={row.kind === "added" ? "commented" : undefined}
            path={file.path}
            pins={undefined}
            row={row}
            tokens={rowTokens}
          />
        ))}
      </div>
      <p>
        <CommentAuthorIcon by="user" />
        {t("在庫が足りないときは、どうなる？")}
      </p>
    </div>
  );
}
