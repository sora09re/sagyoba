import { t } from "../../../../shared/lib/i18n";
import { Text, UnstyledButton, VisuallyHidden } from "@mantine/core";
import { MessageSquare } from "lucide-react";
import { useState } from "react";
import type { StudioFileSummary } from "../../../../entities/flowchart";
import type { ThreadCounts } from "../../model/comments/comments";
import { toFileName } from "../../model/file-sync/file-identity";
import { toUpdatedAtLabel } from "../../model/workspace/updated-at-label";
import { TitleInput } from "../../../../shared/ui/controls";
import { DiagramKindIcon } from "./diagram-kind-icon";
import { NewFileMark, WorkingMark, type WorkingMarkProps } from "./file-marks";

type FileListItemProps = WorkingMarkProps & {
  readonly commentCounts: ThreadCounts | undefined;
  readonly diagram: StudioFileSummary;
  /** 一覧でフォルダの外に出しているときの、入っているフォルダ。 */
  readonly folder: string | undefined;
  readonly isSelected: boolean;
  /** 同じ名前がほかにもあるか。見分けられるよう、ファイルの名前も出す。 */
  readonly isTitleShared: boolean;
  readonly onRename: (title: string) => void;
  readonly onSelect: () => void;
};

/** 一覧の1件。押すと開き、ダブルクリックか F2 で名前を変える。 */
export function FileListItem({
  commentCounts,
  diagram,
  folder,
  isSelected,
  isTitleShared,
  onRename,
  onSelect,
  workingAis,
}: FileListItemProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const fileName = toFileName(diagram.id);
  const startRenaming = () => {
    if (isSelected) setIsRenaming(true);
  };
  const className = isSelected
    ? "diagram-list-item diagram-list-item-selected"
    : "diagram-list-item";

  if (isRenaming && isSelected) {
    return (
      <div className={className} data-file={fileName}>
        <TitleInput
          title={diagram.title}
          onClose={() => {
            setIsRenaming(false);
          }}
          onRename={onRename}
        />
      </div>
    );
  }
  return (
    <UnstyledButton
      aria-keyshortcuts="F2"
      className={className}
      data-file={fileName}
      title={isSelected ? toHint(fileName) : fileName}
      onClick={onSelect}
      onDoubleClick={startRenaming}
      onKeyDown={(event) => {
        if (event.key === "F2") startRenaming();
      }}
    >
      <Text fw={600} size="sm">
        <DiagramKindIcon diagram={diagram} />
        {diagram.title}
        <FileExtension name={fileName} />
        <WorkingMark workingAis={workingAis} />
      </Text>
      {folder !== undefined && <FileName name={`${folder}/`} />}
      {isTitleShared && <FileName name={fileName} />}
      <Text component="time" dateTime={diagram.updatedAt} size="xs">
        {toUpdatedAtLabel(diagram.updatedAt)}
        <NewFileMark id={diagram.id} />
      </Text>
      <CommentCount {...commentCounts} />
    </UnstyledButton>
  );
}

/** 名前の後ろに小さく出す拡張子。名前はファイルの名前と違うことがあるので、つなげずに離して出す。 */
function FileExtension({ name }: { readonly name: string | undefined }) {
  return (
    name !== undefined && (
      <span className="diagram-list-extension">{name.slice(name.lastIndexOf("."))}</span>
    )
  );
}

function FileName({ name }: { readonly name: string | undefined }) {
  return (
    name !== undefined && (
      <Text className="diagram-list-file" size="xs">
        {name}
      </Text>
    )
  );
}

function toHint(fileName: string | undefined): string {
  const hint = t("ダブルクリックか F2 で名前を変更");
  return fileName === undefined ? hint : `${fileName}\n${hint}`;
}

function CommentCount({
  open = 0,
  unread = 0,
}: {
  readonly open?: number;
  readonly unread?: number;
}) {
  return (
    open > 0 && (
      <span className="diagram-list-comments">
        <MessageSquare aria-hidden="true" size={12} />
        <VisuallyHidden>{t("未解決のコメント")}</VisuallyHidden>
        {open}
        {unread > 0 && <span className="diagram-list-unread">{t("AI から {0}件", unread)}</span>}
      </span>
    )
  );
}
