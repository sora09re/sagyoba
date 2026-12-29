import { Stack } from "@mantine/core";
import { toParentFolder, type Subfolder } from "#shared/folders.ts";
import { t } from "../../../../shared/lib/i18n";
import type { FolderNaming, FolderNode } from "../../model/workspace/file-tree";
import { FileRow } from "./file-row";
import { FolderMenu } from "./folder-menu";
import { FolderNameInput } from "./folder-name-input";
import { FolderToggle } from "./folder-toggle";
import type { FileListActions } from "./use-file-list";

type FolderProps = { readonly actions: FileListActions; readonly node: FolderNode };

/** 一覧のフォルダ1つと、その中身。 */
export function FolderSection({ actions, node }: FolderProps) {
  const { drag, naming } = actions;
  const { name, path } = node;
  const isAdding = isNaming(naming, "create", path);
  // 名前を入力する欄を隠さない。
  const isOpen = isAdding || !actions.isClosed(path);

  return (
    <section
      aria-label={t("フォルダ「{0}」", name)}
      className="folder-section"
      data-drop={drag.isDropPlace(path)}
      data-folder={path}
      {...drag.toDropProps(path)}
    >
      <div className="folder-row" {...drag.toDragProps({ kind: "folder", path })}>
        {isNaming(naming, "rename", path) ? (
          <FolderNameInput actions={actions} parent={toParentFolder(path)} renamed={node} />
        ) : (
          <FolderToggle actions={actions} isOpen={isOpen} node={node} />
        )}
        {actions.canChange && <FolderMenu actions={actions} node={node} />}
      </div>
      {isOpen && <FolderContent actions={actions} isAdding={isAdding} node={node} />}
    </section>
  );
}

function isNaming(
  naming: FolderNaming | undefined,
  kind: FolderNaming["kind"],
  path: Subfolder,
): boolean {
  if (naming === undefined || naming.kind !== kind) return false;
  return (naming.kind === "create" ? naming.parent : naming.path) === path;
}

function FolderContent({
  actions,
  isAdding,
  node: { files, folders, path },
}: FolderProps & { readonly isAdding: boolean }) {
  return (
    <Stack className="folder-content" gap={2}>
      {isAdding && <FolderNameInput actions={actions} parent={path} />}
      {folders.map((child) => (
        <FolderSection key={child.path} actions={actions} node={child} />
      ))}
      {files.map((file) => (
        <FileRow key={file.id} actions={actions} file={file} isOutside={false} />
      ))}
      {folders.length + files.length === 0 && !isAdding && (
        <p className="folder-empty">{t("ファイルはありません")}</p>
      )}
    </Stack>
  );
}
