import { Button } from "@mantine/core";
import { use } from "react";
import { readDiffDocument } from "../model/diff-document";
import type { DiffDocument } from "../model/types";
import { t } from "@/shared/lib/i18n";
import { readDiffSource } from "#shared/diff-text.ts";
import { DiffMarksContext } from "./diff-comment-context";
import { DiffFileView } from "./diff-file-view";
import { DiffSourceLine } from "./diff-source-line";
import { useClosedFiles } from "./use-closed-files";
import "./diff-document.css";

/** 差分を、ファイルごとに折りたためる形で出す。見るだけで、書き換えない。 */
export function DiffDocumentView({ document }: { readonly document: DiffDocument }) {
  const files = readDiffDocument(document);
  const marks = use(DiffMarksContext);
  const { closedPaths, isAllClosed, toggle, toggleAll } = useClosedFiles(files, marks);

  return (
    <section aria-label={document.title} className="app-panel diff-document">
      <div className="diff-document-bar">
        <DiffSourceLine source={readDiffSource(document.text)} />
        <span>{t("{0}ファイルの変更", files.length)}</span>
        {files.length > 0 && (
          <Button size="compact-xs" variant="default" onClick={toggleAll}>
            {isAllClosed ? t("すべて開く") : t("すべて折りたたむ")}
          </Button>
        )}
      </div>
      <div className="diff-document-files">
        {files.length === 0 && <p>{t("差分として読める所がありません。")}</p>}
        {files.map((file, index) => (
          <DiffFileView
            // 同じファイルが2度出てくる差分もあるので、順番も足す。
            // oxlint-disable-next-line react/no-array-index-key
            key={`${file.path}:${index}`}
            file={file}
            fileIndex={index}
            marks={marks.filter(({ fileIndex }) => fileIndex === index)}
            isOpen={!closedPaths.has(file.path)}
            onToggle={() => {
              toggle(file.path);
            }}
          />
        ))}
      </div>
    </section>
  );
}
