import { t } from "../../../shared/lib/i18n";
import { useUnreadTitle } from "../model/comments/use-unread-title";
import type { StudioPane } from "../model/studio-tools/use-studio-pane";
import { TimedNotice } from "./timed-notice";
import { DeletedItemNotice } from "./deleted-item-notice";
import { AppUpdateNotice } from "./app-update";
import { FileSyncNotice } from "./file-sync-notice";
import { NewFileNotice } from "./new-file-notice";
import { ScheduleCenter } from "./schedules/schedule-center";
import type { useSchedules } from "./schedules/use-schedules";

type StudioNoticesProps = {
  readonly main: StudioPane;
  readonly onSelectFile: (id: string) => void;
  readonly schedules: ReturnType<typeof useSchedules>;
  readonly side: StudioPane;
};

/** 画面の上に出す知らせと、AI のスケジュール実行の画面。知らせは、重ならないように縦に並べる。 */
export function StudioNotices({ main, onSelectFile, schedules, side }: StudioNoticesProps) {
  const { filesState, history } = main;
  useUnreadTitle(filesState.fileSync.commentLogs);
  const { deletedFile, removedFileNotice } = filesState;
  const { failure, forgetFailure } = filesState.fileSync.folders;
  const { ai } = filesState.fileSync;

  return (
    <div className="studio-notices">
      <ScheduleCenter
        ai={ai}
        listedFiles={filesState.fileSync.listedFiles}
        schedules={schedules}
        onSelectFile={onSelectFile}
      />
      {ai !== undefined && <AppUpdateNotice update={ai.update} onUpdate={ai.onUpdate} />}
      <PaneFileNotice pane={main} />
      {side.filesState.selectedStudioFile !== undefined && <PaneFileNotice pane={side} />}
      <NewFileNotice filesState={filesState} onLeave={history.clearSelection} />
      {failure !== undefined && (
        <TimedNotice
          key={failure}
          actionLabel={t("閉じる")}
          message={failure}
          onAction={forgetFailure}
          onExpire={forgetFailure}
        />
      )}
      {removedFileNotice.title !== undefined && (
        <TimedNotice
          key={removedFileNotice.title}
          actionLabel={t("閉じる")}
          message={t("「{0}」は、ほかの場所で削除されたため閉じました", removedFileNotice.title)}
          onAction={removedFileNotice.close}
          onExpire={removedFileNotice.close}
        />
      )}
      {deletedFile !== undefined && (
        <DeletedItemNotice
          key={deletedFile.id}
          message={t("「{0}」を削除しました", deletedFile.title)}
          onExpire={filesState.forgetDeletedFiles}
          onRestore={() => {
            history.clearSelection();
            void filesState.restoreDeletedFile();
          }}
        />
      )}
    </div>
  );
}

/** 左右の画面の1つで開いているファイルの知らせ。 */
function PaneFileNotice({ pane: { filesState, history } }: { readonly pane: StudioPane }) {
  const { canUndo, deleteFile, fileSync, selectedStudioFile } = filesState;
  return (
    <FileSyncNotice
      canUndo={canUndo && fileSync.applied?.isEdited !== true}
      fileSync={fileSync}
      onDiscard={() => {
        history.clearSelection();
        if (selectedStudioFile !== undefined) void deleteFile(selectedStudioFile.id);
      }}
      onUndo={history.undoAndClearSelection}
    />
  );
}
