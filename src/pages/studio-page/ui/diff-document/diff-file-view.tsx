import { VisuallyHidden } from "@mantine/core";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useId, useRef } from "react";
import type { DiffFile } from "#shared/diff-text.ts";
import type { DiffMark } from "../../model/comments/diff-line-places";
import { t } from "@/shared/lib/i18n";
import { DiffLines } from "./diff-lines";

const statusLabels = {
  added: t("追加されたファイル"),
  copied: t("コピーされたファイル"),
  modified: undefined,
  removed: t("削除されたファイル"),
  renamed: t("名前が変わったファイル"),
} as const satisfies Record<DiffFile["status"], string | undefined>;

type DiffFileViewProps = {
  readonly file: DiffFile;
  /** 差分の中で、何番目のファイルか。 */
  readonly fileIndex: number;
  readonly isOpen: boolean;
  /** このファイルの、コメントの付いた行。 */
  readonly marks: readonly DiffMark[];
  readonly onToggle: () => void;
};

/** 1つのファイルの差分。名前の行は、読んでいるあいだ上に残る。 */
export function DiffFileView({ file, fileIndex, isOpen, marks, onToggle }: DiffFileViewProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const bodyId = useId();
  const status = statusLabels[file.status];
  const Chevron = isOpen ? ChevronDown : ChevronRight;

  const toggle = () => {
    // 途中まで読んで閉じると、ずっと後ろのファイルに飛ぶので、先にこのファイルの頭へ戻す。
    const section = sectionRef.current;
    const top = section?.parentElement?.getBoundingClientRect().top ?? 0;
    if (isOpen && section !== null && section.getBoundingClientRect().top < top) {
      section.scrollIntoView({ behavior: "instant", block: "start" });
    }
    onToggle();
  };

  return (
    <section ref={sectionRef} aria-label={file.path} className="diff-file">
      <button aria-controls={bodyId} aria-expanded={isOpen} type="button" onClick={toggle}>
        <Chevron aria-hidden="true" size={16} />
        <span className="diff-file-path">
          {file.previousPath !== undefined && `${file.previousPath} → `}
          {file.path}
        </span>
        {status !== undefined && <span className="diff-file-status">{status}</span>}
        <span className="diff-file-added">
          <VisuallyHidden>{t("追加 {0}行", file.addedCount)}</VisuallyHidden>
          <span aria-hidden="true">+{file.addedCount}</span>
        </span>
        <span className="diff-file-removed">
          <VisuallyHidden>{t("削除 {0}行", file.removedCount)}</VisuallyHidden>
          <span aria-hidden="true">−{file.removedCount}</span>
        </span>
      </button>
      <div hidden={!isOpen} id={bodyId}>
        {isOpen && <DiffFileBody file={file} fileIndex={fileIndex} marks={marks} />}
      </div>
    </section>
  );
}

function DiffFileBody({
  file,
  fileIndex,
  marks,
}: Pick<DiffFileViewProps, "file" | "fileIndex" | "marks">) {
  const { hidden, hunks } = file;
  if (hidden === "binary") {
    return <p>{t("バイナリファイルのため、中身は表示できません。")}</p>;
  }
  if (hidden === "combined") return <p>{t("マージの差分は表示できません。")}</p>;
  if (hunks.length === 0) return <p>{t("行の変更はありません。")}</p>;
  return <DiffLines file={file} fileIndex={fileIndex} marks={marks} />;
}
