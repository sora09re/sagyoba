import { Button } from "@mantine/core";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import {
  addKanbanColumn,
  moveKanbanColumn,
  readKanban,
  type KanbanEdit,
} from "../../../../entities/kanban";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import { TitleInput } from "../../../../shared/ui/editable-title";
import { CardMotion } from "./card-motion";
import { KanbanColumnView } from "./kanban-column";
import { useBoardEdit } from "./use-board-edit";
import "../markdown-editor/markdown-editor.css";
import "./kanban.css";

type KanbanBoardProps = {
  readonly document: { readonly text: string; readonly title: string };
  readonly onEdit: (edit: KanbanEdit) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** カンバンのノートの画面。見出しを列、その下の項目をカードとして並べる。 */
export function KanbanBoard({ document, onEdit, onOpenFile }: KanbanBoardProps) {
  const boardRef = useRef<HTMLElement>(null);
  /** メニューから動かしたカードか列のボタンの場所と、動かす前の文。 */
  const movedRef = useRef<{ readonly from: string; readonly menu: string }>(undefined);
  const { columnDrag, drag, edit, ownEditRef } = useBoardEdit(onEdit);
  const shownText = toUnixLines(document.text);
  const columns = readKanban(shownText);

  // 列を移ったカードは作り直され、列は順番で見分けているので、続けてキーで動かせるよう、フォーカスを戻す。
  useEffect(() => {
    const moved = movedRef.current;
    if (moved === undefined || moved.from === document.text) return;
    movedRef.current = undefined;
    boardRef.current?.querySelector<HTMLElement>(moved.menu)?.focus();
  });

  return (
    <section ref={boardRef} aria-label={document.title} className="app-panel kanban">
      <CardMotion boardRef={boardRef} columns={columns} ownEditRef={ownEditRef} text={shownText} />
      <PaneTools>
        <HistoryButtons size="md" />
      </PaneTools>
      <div className="kanban-columns" {...columnDrag.boardProps}>
        {columns.map((column, index) => (
          <KanbanColumnView
            // 列には ID がなく、同じ名前の列もあるので、順番で見分ける。
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            column={column}
            columnCount={columns.length}
            columnDrag={columnDrag}
            drag={drag}
            index={index}
            onEdit={edit}
            onMoveByMenu={(id, change) => {
              movedRef.current = {
                from: document.text,
                menu: `[data-card-id="${CSS.escape(id)}"] .kanban-card-menu`,
              };
              edit(change);
            }}
            onMoveColumnByMenu={(toIndex) => {
              movedRef.current = {
                from: document.text,
                menu: `[data-column-index="${toIndex}"] .kanban-column-menu`,
              };
              edit(moveKanbanColumn(index, toIndex));
            }}
            onOpenFile={onOpenFile}
          />
        ))}
        <NewColumn
          onAdd={(title) => {
            edit(addKanbanColumn(title));
          }}
        />
      </div>
    </section>
  );
}

function toUnixLines(text: string): string {
  return text.replaceAll("\r\n", "\n");
}

function NewColumn({ onAdd }: { readonly onAdd: (title: string) => void }) {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <div className="kanban-new-column">
      {isAdding ? (
        <TitleInput
          title=""
          onClose={() => {
            setIsAdding(false);
          }}
          onRename={onAdd}
        />
      ) : (
        <Button
          color="gray"
          leftSection={<Plus size={14} />}
          size="compact-sm"
          variant="subtle"
          onClick={() => {
            setIsAdding(true);
          }}
        >
          {t("列を追加")}
        </Button>
      )}
    </div>
  );
}
