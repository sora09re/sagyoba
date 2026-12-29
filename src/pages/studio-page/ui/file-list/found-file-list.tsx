import { Stack } from "@mantine/core";
import { t } from "../../../../shared/lib/i18n";
import { searchFiles } from "../../model/file-search/search-files";
import type { ReceivedFiles } from "../../model/session/listed-files";
import { toPinnedFirst } from "../../model/workspace/pinned-files";
import { EmptyMessage } from "../../../../shared/ui/controls";
import { FileRow } from "./file-row";
import { FoundPassages, type FoundPassageActions } from "./found-passages";
import { useFileList, type FileListProps } from "./use-file-list";

type FoundFileListProps = FileListProps &
  Pick<FoundPassageActions, "onOpenThread"> & {
    readonly receivedFiles: ReceivedFiles;
    readonly words: readonly string[];
  };

/** 探した言葉を含むファイルと、その言葉のある所。フォルダに分けず、見つかったものだけを並べる。 */
export function FoundFileList({
  onOpenThread,
  receivedFiles,
  words,
  ...props
}: FoundFileListProps) {
  const actions = useFileList(props);
  const { commentLogs, onSelectFile, studioFiles } = props;
  const files = toPinnedFirst(studioFiles, actions.pinnedIds);
  const found = searchFiles({ commentLogs, files, receivedFiles, words });
  if (found.length === 0)
    return (
      <EmptyMessage mood="searching" size={56}>
        {t("一致するものはありません。")}
      </EmptyMessage>
    );
  return (
    <Stack aria-label={t("見つかったファイル")} className="found-files" gap={2}>
      {found.map((item) => (
        <div key={item.file.id}>
          <FileRow actions={actions} file={item.file} isOutside />
          <FoundPassages
            found={item}
            words={words}
            onOpenThread={onOpenThread}
            onSelectFile={onSelectFile}
          />
        </div>
      ))}
    </Stack>
  );
}
