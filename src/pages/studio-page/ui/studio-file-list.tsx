import { t } from "../../../shared/lib/i18n";
import { Stack, Text } from "@mantine/core";
import type { Subfolder } from "#shared/folders.ts";
import { toFileTree } from "../model/workspace/file-tree";
import { FileRow } from "./file-list/file-row";
import { FolderNameInput } from "./file-list/folder-name-input";
import { FolderSection } from "./file-list/folder-section";
import { useFileList, type FileListActions, type FileListProps } from "./file-list/use-file-list";

/** 図のフォルダの直下。 */
const root: Subfolder | undefined = undefined;

/** 左のメニューのファイルの一覧。 */
export function StudioFileList(props: FileListProps) {
  const actions = useFileList(props);
  const hasFolders = actions.folders.length > 0 || actions.naming !== undefined;
  if (props.studioFiles.length === 0 && !hasFolders) {
    return <Text className="diagram-list-empty">{t("最初のファイルを作成してください。")}</Text>;
  }
  return <FileTreeList actions={actions} />;
}

/** ピン留めしたもの、フォルダ、フォルダに入っていないものの順に並べる。 */
function FileTreeList({ actions }: { readonly actions: FileListActions }) {
  const { drag, layout, naming, pinnedIds, studioFiles } = actions;
  const pinned = studioFiles.filter(({ id }) => pinnedIds.has(id));
  const tree = toFileTree(
    studioFiles.filter(({ id }) => !pinnedIds.has(id)),
    layout,
  );
  // ピン留めで行が動いても、作り直さずフォーカスを残せるよう、1つの並びにする。
  const rows = [
    ...pinned.map((file) => <FileRow key={file.id} actions={actions} file={file} isOutside />),
    naming?.kind === "create" && naming.parent === root && (
      <FolderNameInput key="new-folder" actions={actions} parent={root} />
    ),
    ...tree.folders.map((node) => (
      <FolderSection key={`folder:${node.path}`} actions={actions} node={node} />
    )),
    ...tree.files.map((file) => (
      <FileRow key={file.id} actions={actions} file={file} isOutside={false} />
    )),
  ];
  return (
    <Stack
      aria-label={t("保存済みのファイル")}
      className="diagram-list-root"
      data-drop={drag.isDropPlace(root)}
      gap={2}
      {...drag.toDropProps(root)}
    >
      {rows}
    </Stack>
  );
}
