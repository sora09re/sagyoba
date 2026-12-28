import type { StudioFileSummary } from "../../../../features/studio-file";
import { toLinkedFiles } from "../../model/comments/linked-files";
import { toFileName } from "../../model/file-sync/file-identity";
import type { useFileSync } from "../../model/file-sync/use-file-sync";
import { SchedulesModal } from "./schedules-modal";
import type { useSchedules } from "./use-schedules";

type ScheduleCenterProps = {
  /** 同期していなければ undefined。 */
  readonly ai: ReturnType<typeof useFileSync>["ai"];
  readonly listedFiles: readonly StudioFileSummary[];
  readonly onSelectFile: (id: string) => void;
  readonly schedules: ReturnType<typeof useSchedules>;
};

/** AI のスケジュール実行の画面。結果からファイルを開くと、画面を閉じる。 */
export function ScheduleCenter({
  ai,
  listedFiles,
  onSelectFile,
  schedules: { close, isOpen, onChangeTab, tab },
}: ScheduleCenterProps) {
  return (
    ai !== undefined && (
      <SchedulesModal
        board={ai.schedules}
        calls={ai.calls}
        delayedComments={ai.delayedComments}
        files={toLinkedFiles(listedFiles)}
        isOpen={isOpen}
        tab={tab}
        onChange={ai.onChangeSchedule}
        onChangeDelayedComment={ai.onChangeDelayedComment}
        onChangeFolder={ai.onChangeFolder}
        onChangeTab={onChangeTab}
        onClose={close}
        onOpenFile={(name) => {
          const id = listedFiles.find((file) => toFileName(file.id) === name)?.id;
          if (id === undefined) return false;
          onSelectFile(id);
          close();
          return true;
        }}
      />
    )
  );
}
