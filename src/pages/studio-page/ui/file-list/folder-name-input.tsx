import { toChildFolder, type Subfolder } from "#shared/folders.ts";
import { t } from "../../../../shared/lib/i18n";
import type { FolderNode } from "../../model/workspace/file-tree";
import { TitleInput } from "../../../../shared/ui/controls";
import type { FileListActions } from "./use-file-list";

/** 新しいフォルダか、名前を変えるフォルダの名前を入力する欄。 */
export function FolderNameInput({
  actions,
  parent,
  renamed,
}: {
  readonly actions: Pick<FileListActions, "change" | "onInvalidName" | "setNaming">;
  readonly parent: Subfolder | undefined;
  readonly renamed?: FolderNode;
}) {
  return (
    <TitleInput
      label={t("フォルダの名前")}
      title={renamed?.name ?? ""}
      onClose={() => {
        actions.setNaming(undefined);
      }}
      onRename={(name) => {
        const folder = toChildFolder(parent, name);
        if (folder === undefined) actions.onInvalidName();
        else
          actions.change(
            renamed === undefined
              ? { action: "create", folder }
              : { action: "move-folder", from: renamed.path, to: folder },
          );
      }}
    />
  );
}
