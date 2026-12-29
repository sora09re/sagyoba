import { ActionIcon, Menu } from "@mantine/core";
import {
  Ellipsis,
  FolderInput,
  FolderOutput,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { isInFolder, toChildFolder, toParentFolder, type Subfolder } from "#shared/folders.ts";
import { t } from "../../../../shared/lib/i18n";
import type { FolderNode } from "../../model/workspace/file-tree";
import type { FileListActions } from "./use-file-list";

type FolderMenuProps = {
  readonly actions: Pick<
    FileListActions,
    "change" | "folders" | "onCreateFile" | "setClosed" | "setNaming"
  >;
  readonly node: FolderNode;
};

/** フォルダの操作。 */
export function FolderMenu({ actions, node: { isEmpty, name, path } }: FolderMenuProps) {
  const parent = toParentFolder(path);
  const moveTo = (target?: Subfolder) => () => {
    const to = toChildFolder(target, name);
    if (to !== undefined) actions.change({ action: "move-folder", from: path, to });
  };
  const targets = actions.folders.filter((other) => other !== parent && !isInFolder(other, path));
  return (
    // 選んだあとに出る名前の入力欄から、フォーカスを奪わない。
    <Menu position="bottom-end" returnFocus={false} shadow="md">
      <Menu.Target>
        <ActionIcon
          aria-label={t("フォルダ「{0}」の操作", name)}
          className="folder-menu"
          color="gray"
          size="sm"
          variant="subtle"
        >
          <Ellipsis size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="folder-move-menu">
        <Menu.Item
          leftSection={<Plus size={14} />}
          onClick={() => {
            actions.setClosed(path, false);
            actions.onCreateFile(path);
          }}
        >
          {t("この中に新規作成")}
        </Menu.Item>
        <Menu.Item
          leftSection={<FolderPlus size={14} />}
          onClick={() => {
            actions.setClosed(path, false);
            actions.setNaming({ kind: "create", parent: path });
          }}
        >
          {t("この中にフォルダを作成")}
        </Menu.Item>
        <Menu.Item
          leftSection={<Pencil size={14} />}
          onClick={() => {
            actions.setNaming({ kind: "rename", path });
          }}
        >
          {t("名前を変更")}
        </Menu.Item>
        <Menu.Item
          color="red"
          disabled={!isEmpty}
          leftSection={<Trash2 size={14} />}
          onClick={() => {
            actions.change({ action: "remove", folder: path });
          }}
        >
          {isEmpty ? t("削除") : t("削除（空のときだけ）")}
        </Menu.Item>
        {(parent !== undefined || targets.length > 0) && <Menu.Label>{t("移動先")}</Menu.Label>}
        {parent !== undefined && (
          <Menu.Item leftSection={<FolderOutput size={14} />} onClick={moveTo()}>
            {t("フォルダの外へ出す")}
          </Menu.Item>
        )}
        {targets.map((target) => (
          <Menu.Item key={target} leftSection={<FolderInput size={14} />} onClick={moveTo(target)}>
            {target}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
