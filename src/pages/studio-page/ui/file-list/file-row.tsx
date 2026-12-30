import type { StudioFileSummary } from "../../../../entities/flowchart";
import { toFileName } from "../../model/file-sync/file-identity";
import { FileListItem } from "../file-list-item";
import { PinButton } from "../pin-button";
import { SideButton } from "../side-button";
import { FileMenu } from "./file-menu";
import type { FileRowActions } from "./file-row-actions";

type FileRowProps = {
  readonly actions: FileRowActions;
  readonly file: StudioFileSummary;
  /** ピン留めか検索で、フォルダの外に出しているか。入っているフォルダの名前を添える。 */
  readonly isOutside: boolean;
};

/** 一覧の1行。 */
export function FileRow({ actions, file, isOutside }: FileRowProps) {
  const { id, title } = file;
  const name = toFileName(id);
  const folder = actions.findFolder(id);
  return (
    <div
      className="diagram-list-row"
      {...(name !== undefined && actions.drag.toDragProps({ folder, kind: "file", name }))}
    >
      <FileListItem
        commentCounts={actions.commentCounts.get(name ?? "")}
        diagram={file}
        folder={isOutside ? folder : undefined}
        isSelected={id === actions.selectedStudioFileId}
        isTitleShared={actions.studioFiles.some(
          (other) => other.id !== id && other.title === title,
        )}
        onRename={(next) => {
          actions.onRenameFile(id, next);
        }}
        onSelect={() => {
          actions.onSelectFile(id);
        }}
        workingAis={actions.workingAis.get(name ?? "")}
      />
      {/* 押す所を減らすため、ふだんはピン留めとメニューだけにする。右に開いているものは、その印も出す。 */}
      <div className="diagram-list-actions">
        {id === actions.sideDocumentId && (
          <SideButton
            isOpen
            title={title}
            onToggle={() => {
              actions.onToggleSide(id);
            }}
          />
        )}
        <PinButton id={id} isPinned={actions.pinnedIds.has(id)} title={title} />
        <FileMenu
          actions={actions}
          folder={folder}
          id={id}
          isChat={file.kind === "chat"}
          name={name}
          title={title}
        />
      </div>
    </div>
  );
}
