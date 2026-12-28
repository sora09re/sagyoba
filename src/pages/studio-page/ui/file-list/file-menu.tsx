import { ActionIcon, Menu } from "@mantine/core";
import {
  Columns2,
  CopyPlus,
  Ellipsis,
  FolderInput,
  FolderOutput,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { FolderChange, Subfolder } from "#shared/folders.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";

type FileMenuActions = {
  readonly canChange: boolean;
  readonly change: (change: FolderChange) => void;
  readonly folders: readonly Subfolder[];
  readonly onDeleteFile: (id: string) => void;
  readonly onDuplicateFile: (id: string) => void;
  readonly onToggleSide: (id: string) => void;
  readonly selectedStudioFileId: string | undefined;
  readonly sideDocumentId: string | undefined;
};

type FileMenuProps = {
  readonly actions: FileMenuActions;
  /** 今入っているフォルダ。 */
  readonly folder: Subfolder | undefined;
  readonly id: string;
  readonly isChat: boolean;
  readonly name: SyncedFileName | undefined;
  readonly title: string;
};

/** ファイルの操作。ドラッグを使えないスマホやキーボードでも、ここからフォルダへ移せる。 */
export function FileMenu({ actions, folder, id, isChat, name, title }: FileMenuProps) {
  const { canChange } = actions;
  const canOpenInSide = id !== actions.selectedStudioFileId && id !== actions.sideDocumentId;
  return (
    <Menu position="bottom-end" shadow="md">
      <Menu.Target>
        <ActionIcon
          aria-label={t("「{0}」の操作", title)}
          className="diagram-list-menu"
          color="gray"
          size={24}
          variant="subtle"
        >
          <Ellipsis size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="folder-move-menu">
        {canOpenInSide && (
          <MenuAction
            className="diagram-list-side"
            icon={Columns2}
            label={t("右に並べて開く")}
            onClick={() => {
              actions.onToggleSide(id);
            }}
          />
        )}
        {/* 会話の中身はサーバーが写すので、つながっているときだけ複製できる。 */}
        {(canChange || !isChat) && (
          <MenuAction
            icon={CopyPlus}
            label={t("複製")}
            onClick={() => {
              actions.onDuplicateFile(id);
            }}
          />
        )}
        <Menu.Item
          color="red"
          leftSection={<Trash2 size={14} />}
          onClick={() => {
            actions.onDeleteFile(id);
          }}
        >
          {t("削除")}
        </Menu.Item>
        {canChange && name !== undefined && actions.folders.length > 0 && (
          <MoveItems actions={actions} folder={folder} name={name} />
        )}
      </Menu.Dropdown>
    </Menu>
  );
}

type MenuActionProps = {
  readonly className?: string;
  readonly icon: LucideIcon;
  readonly label: string;
  readonly onClick: () => void;
};

function MenuAction({ icon: Icon, label, ...props }: MenuActionProps) {
  return (
    <Menu.Item leftSection={<Icon size={14} />} {...props}>
      {label}
    </Menu.Item>
  );
}

type MoveItemsProps = Pick<FileMenuProps, "folder"> & {
  readonly actions: Pick<FileMenuActions, "change" | "folders">;
  readonly name: SyncedFileName;
};

/** 移せるフォルダの一覧。 */
function MoveItems({ actions: { change, folders }, folder, name }: MoveItemsProps) {
  const targets = folders.filter((other) => other !== folder);
  return (
    <>
      <Menu.Label>{t("移動先")}</Menu.Label>
      {folder !== undefined && (
        <MenuAction
          icon={FolderOutput}
          label={t("フォルダの外へ出す")}
          onClick={() => {
            change({ action: "move-file", name });
          }}
        />
      )}
      {targets.map((target) => (
        <MenuAction
          key={target}
          icon={FolderInput}
          label={target}
          onClick={() => {
            change({ action: "move-file", folder: target, name });
          }}
        />
      ))}
    </>
  );
}
