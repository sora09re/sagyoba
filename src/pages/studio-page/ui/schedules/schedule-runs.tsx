import { Button, Text } from "@mantine/core";
import { FileText } from "lucide-react";
import type { ScheduleRun } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import type { LinkedFile } from "../../model/comments/linked-files";
import { CommentFilesContext } from "../comments/comment-files-context";
import { CommentText } from "../comments/comment-text";
import { toRunTimeLabel } from "./schedule-labels";
import { ScheduleOutcome } from "./schedule-outcome";

type ScheduleRunsProps = {
  /** 今あるファイル。消したものは、名前だけを出す。 */
  readonly files: readonly LinkedFile[];
  readonly onOpenFile: (name: string) => boolean;
  readonly runs: readonly ScheduleRun[];
};

/** いつ動いて、どうなったか。新しい順。 */
export function ScheduleRuns({ files, onOpenFile, runs }: ScheduleRunsProps) {
  if (runs.length === 0) {
    return (
      <Text c="dimmed" size="sm">
        {t("実行結果はまだありません。")}
      </Text>
    );
  }
  return (
    <CommentFilesContext value={{ files, linkable: files, openFile: onOpenFile }}>
      <ul className="schedule-list">
        {runs.map((run) => (
          <li key={run.id} className="schedule-run">
            <div className="schedule-run-heading">
              <ScheduleOutcome run={run} />
              <strong>{run.title}</strong>
              <time dateTime={run.startedAt}>{toRunTimeLabel(run)}</time>
            </div>
            <RunResult files={files} run={run} onOpenFile={onOpenFile} />
          </li>
        ))}
      </ul>
    </CommentFilesContext>
  );
}

function RunResult({
  files,
  onOpenFile,
  run: { outcome },
}: Omit<ScheduleRunsProps, "runs"> & { readonly run: ScheduleRun }) {
  if (outcome.kind === "running") return false;
  if (outcome.kind === "interrupted") {
    return <Text size="sm">{t("実行が終わる前に、Sagyoba が終了しました。")}</Text>;
  }
  return (
    <>
      {outcome.kind === "failed" && <Text size="sm">{outcome.reason}</Text>}
      {outcome.files.length > 0 && (
        <fieldset aria-label={t("作成・変更されたファイル")} className="schedule-files">
          {outcome.files.map((name) => (
            <Button
              key={name}
              leftSection={<FileText size={12} />}
              disabled={!files.some((file) => file.name === name)}
              size="compact-xs"
              variant="light"
              onClick={() => {
                onOpenFile(name);
              }}
            >
              {name}
            </Button>
          ))}
        </fieldset>
      )}
      {outcome.kind === "finished" && outcome.text !== undefined && (
        <details>
          <summary>{t("AI の報告を読む")}</summary>
          <CommentText aiNames={[]} text={outcome.text} />
        </details>
      )}
    </>
  );
}
