import { t } from "../../../../shared/lib/i18n";
import { Button } from "@mantine/core";
import type { FlowchartChanges } from "../../../../entities/flowchart";
import type { FileSyncProblem } from "../../model/file-sync/file-sync-entry";
import type { useFileSync } from "../../model/session/use-file-sync";
import { DismissibleNotice } from "../../../../shared/ui/controls";

type FileSyncNoticeProps = {
  readonly fileSync: ReturnType<typeof useFileSync>;
  /** 「元に戻す」で、届いた変更が戻る。 */
  readonly canUndo: boolean;
  /** ファイルがなくなった図を、画面からも消す。 */
  readonly onDiscard: () => void;
  readonly onUndo: () => void;
};

const noNotice = undefined;

/** ファイルとの同期のお知らせ。止まった理由と選び方、またはファイルから届いた変更の数を出す。 */
export function FileSyncNotice({ canUndo, fileSync, onDiscard, onUndo }: FileSyncNoticeProps) {
  const { changes, changesNotice, connectionProblem, problem } = fileSync;

  if (problem !== undefined) {
    return (
      <div className="file-sync-notice file-sync-notice-problem" role="alert">
        <div>
          <strong>{toProblemTitle(problem)}</strong>
          <ProblemDetail problem={problem} />
        </div>
        <div className="file-sync-notice-actions">
          {problem.kind === "conflict" && (
            <Button size="xs" onClick={fileSync.resolveWithFile}>
              {t("ファイルの図を使う")}
            </Button>
          )}
          <Button size="xs" variant="default" onClick={fileSync.resolveWithDiagram}>
            {problem.kind === "missing" ? t("ファイルに戻す") : t("画面の図で上書きする")}
          </Button>
          {problem.kind === "missing" && (
            <Button size="xs" variant="default" onClick={onDiscard}>
              {t("一覧から削除")}
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (connectionProblem !== undefined) {
    return <ConnectionProblem isRefused={connectionProblem === "refused"} />;
  }

  return changes === undefined ? (
    noNotice
  ) : (
    <DismissibleNotice onDismiss={changesNotice.close}>
      <span>{t("ファイルの変更を反映しました（{0}）", toChangesLabel(changes))}</span>
      {canUndo && (
        <Button
          size="xs"
          variant="default"
          onBlur={changesNotice.release}
          onClick={() => {
            changesNotice.close();
            onUndo();
          }}
          onFocus={changesNotice.hold}
          onMouseEnter={changesNotice.hold}
          onMouseLeave={changesNotice.release}
        >
          {t("元に戻す")}
        </Button>
      )}
    </DismissibleNotice>
  );
}

/** 一度もつながっていないとき（isRefused）と、途中で切れたときの知らせ。 */
function ConnectionProblem({ isRefused }: { readonly isRefused: boolean }) {
  return (
    <div className="file-sync-notice file-sync-notice-problem" role="alert">
      <div>
        <strong>
          {isRefused ? t("フォルダに接続できません。") : t("ファイルとの同期が切れています。")}
        </strong>
        <div className="file-sync-notice-detail">
          {isRefused
            ? t("Sagyoba を起動したターミナルに出ている URL を、このブラウザで開いてください。")
            : t(
                "編集内容はブラウザに残ります。Sagyoba を起動し直し、ターミナルに出る URL をこのブラウザで開くと、再接続します。",
              )}
        </div>
      </div>
    </div>
  );
}

function ProblemDetail({ problem }: { readonly problem: FileSyncProblem }) {
  const detail =
    problem.kind === "missing"
      ? t("表示しているのは、画面に残っている最後の内容です。不要なら、一覧から削除できます。")
      : "message" in problem && problem.message;
  return detail !== false && <div className="file-sync-notice-detail">{detail}</div>;
}

function toProblemTitle({ kind, name }: FileSyncProblem): string {
  const titles = {
    conflict: t("{0} は、編集中にほかの場所でも変更されました。", name),
    failed: t("{0} に保存できませんでした。", name),
    invalid: t("{0} を図として読めません。前の図を表示しています。", name),
    missing: t("{0} は、ほかの場所で削除されたか、名前が変更されました。", name),
  } as const;

  return titles[kind];
}

function toChangesLabel({ added, changed, removed }: FlowchartChanges): string {
  return [
    ...(added > 0 ? [t("追加 {0}", added)] : []),
    ...(changed > 0 ? [t("変更 {0}", changed)] : []),
    ...(removed > 0 ? [t("削除 {0}", removed)] : []),
  ].join("・");
}
