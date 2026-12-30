import { Button } from "@mantine/core";
import { t } from "../../../../shared/lib/i18n";
import type { SourceWriteResult } from "../../model/file-sync/file-sync-entry";
import { CopyButton } from "../../../../shared/ui/copy-button";
import { SourceEditor } from "./source-editor";
import { useSourceDraft } from "./use-source-draft";
import "./source-view.css";

type SourceViewProps = {
  readonly id: string;
  readonly isConnected: boolean;
  readonly onWrite: (shown: string, next: string) => Promise<SourceWriteResult>;
  /** ディスクにある、ファイルの中身。 */
  readonly source: string;
  readonly title: string;
};

/** どの種類のファイルでも、元の中身をそのまま見て、直せる画面。書きかけで壊れないよう、保存は押したときだけにする。 */
export function SourceView({ id, isConnected, onWrite, source, title }: SourceViewProps) {
  const draft = useSourceDraft({ id, onWrite, source });
  const save = () => void draft.save();

  return (
    <section aria-label={title} className="app-panel source-view">
      <div className="source-view-bar">
        <output>{draft.isChanged && t("保存していない変更があります")}</output>
        <CopyButton label={t("中身をコピー")} text={source} />
        {draft.isChanged && !draft.isOutdated && (
          <Button size="compact-sm" variant="default" onClick={draft.discard}>
            {t("変更を捨てる")}
          </Button>
        )}
        <Button
          disabled={!draft.isChanged || draft.isOutdated || !isConnected}
          loading={draft.isSaving}
          size="compact-sm"
          onClick={save}
        >
          {t("保存")}
        </Button>
      </div>
      <SourceProblem draft={draft} />
      <SourceEditor text={draft.text} onChange={draft.write} onSave={save} />
    </section>
  );
}

/** 保存できない理由と、選び方。 */
function SourceProblem({ draft }: { readonly draft: ReturnType<typeof useSourceDraft> }) {
  if (draft.isOutdated) {
    return (
      <div className="source-view-problem" role="alert">
        <p>{t("直しているあいだに、ほかの場所でファイルが変わりました。")}</p>
        <Button size="compact-sm" onClick={draft.discard}>
          {t("今のファイルを使う")}
        </Button>
        <Button size="compact-sm" variant="default" onClick={draft.keepDraft}>
          {t("自分の変更を残す")}
        </Button>
      </div>
    );
  }
  return (
    draft.problem !== undefined && (
      <div className="source-view-problem" role="alert">
        <p>{toProblemText(draft.problem)}</p>
      </div>
    )
  );
}

function toProblemText(problem: SourceWriteResult): string {
  if (problem.kind === "invalid")
    return t("この中身は読めないので、保存していません。{0}", problem.message);
  if (problem.kind === "failed") return t("保存できませんでした。{0}", problem.message);
  return t("今は保存できません。画面の知らせを確かめてから、もう一度保存してください。");
}
