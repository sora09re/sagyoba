import { t } from "../../../shared/lib/i18n";
import type { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import { TimedNotice } from "../../../shared/ui/feedback";

type NewFileNoticeProps = {
  readonly filesState: ReturnType<typeof useStudioFiles>;
  /** 今の図を離れる前に、選んでいるものを外す。 */
  readonly onLeave: () => void;
};

/** フォルダに新しいファイルができた知らせ。見ているページは変えず、ボタンを押したときだけ開く。 */
export function NewFileNotice({ filesState, onLeave }: NewFileNoticeProps) {
  const { studioFiles, newFileNotice, selectFile, side } = filesState;
  const files = studioFiles.filter(
    ({ id }) => newFileNotice.noticedIds.includes(id) && id !== side.document?.id,
  );
  const newest = files.find(({ id }) => id === newFileNotice.noticedIds.at(-1)) ?? files.at(-1);

  return newest === undefined ? undefined : (
    <TimedNotice
      key={newest.id}
      actionLabel={t("開く")}
      message={
        files.length === 1
          ? t("「{0}」ができました", newest.title)
          : t("「{0}」など{1}件ができました", newest.title, files.length)
      }
      onAction={() => {
        onLeave();
        newFileNotice.closeNewFileNotice();
        void selectFile(newest.id);
      }}
      onExpire={newFileNotice.closeNewFileNotice}
    />
  );
}
