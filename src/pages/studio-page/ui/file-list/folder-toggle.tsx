import { UnstyledButton } from "@mantine/core";
import { ChevronRight, Folder, FolderOpen } from "lucide-react";
import type { AiName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { toFileName } from "../../model/file-sync/file-identity";
import { toFilesInside, type FolderNode } from "../../model/workspace/file-tree";
import { WorkingMark } from "../file-marks";
import type { FileListActions } from "./use-file-list";

type FolderToggleProps = {
  readonly actions: FileListActions;
  readonly isOpen: boolean;
  readonly node: FolderNode;
};

/** フォルダの名前。押すと開け閉めする。 */
export function FolderToggle({ actions, isOpen, node }: FolderToggleProps) {
  const inside = toFilesInside(node);
  const hasSelected = inside.some(({ id }) => id === actions.selectedStudioFileId);
  const Icon = isOpen ? FolderOpen : Folder;
  return (
    <UnstyledButton
      aria-expanded={isOpen}
      className="folder-toggle"
      data-has-selected={!isOpen && hasSelected}
      onClick={() => {
        actions.setClosed(node.path, isOpen);
      }}
    >
      <ChevronRight aria-hidden="true" className="folder-chevron" size={14} />
      <Icon aria-hidden="true" size={16} />
      <span className="folder-name">{node.name}</span>
      <span className="folder-count">{inside.length}</span>
      {!isOpen && (
        <>
          <WorkingMark workingAis={findWorkingInside(actions, inside)} />
          <UnreadCount count={countUnread(actions, inside)} />
        </>
      )}
    </UnstyledButton>
  );
}

function countUnread(
  { commentCounts }: FileListActions,
  files: readonly { readonly id: string }[],
): number {
  return files.reduce(
    (total, { id }) => total + (commentCounts.get(toFileName(id) ?? "")?.unread ?? 0),
    0,
  );
}

/** 中のどれかのファイルに、今対応している AI の名前。いなければ undefined。 */
function findWorkingInside(
  { workingAis }: FileListActions,
  files: readonly { readonly id: string }[],
): readonly AiName[] | undefined {
  const names = new Set(files.flatMap(({ id }) => workingAis.get(toFileName(id) ?? "") ?? []));
  return names.size === 0 ? undefined : [...names];
}

/** 閉じたフォルダの中に、まだ読んでいない返事があることを知らせる。 */
function UnreadCount({ count }: { readonly count: number }) {
  return count > 0 && <span className="diagram-list-unread">{t("AI から {0}件", count)}</span>;
}
