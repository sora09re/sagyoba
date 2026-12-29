import { useRef } from "react";
import { moveKanbanColumn, type KanbanEdit } from "../../../../entities/kanban";
import { useColumnDrag } from "../../../../shared/ui/controls";
import { useCardDrag } from "./use-card-drag";

/** この画面でした編集。ほかで変わったものと見分ける。 */
export type OwnEdit = {
  /** ドラッグで動かしたカード。もう離した所にあるので、元の所から動かし直さない。 */
  readonly droppedId: string | undefined;
  readonly text: string;
};

/** カンバンの編集とドラッグ。編集してできた文を覚えておき、AI などが変えたものと見分けられるようにする。 */
export function useBoardEdit(onEdit: (edit: KanbanEdit) => Promise<void>) {
  const ownEditRef = useRef<OwnEdit>(undefined);
  const edit = (change: KanbanEdit, droppedId?: string) =>
    void onEdit((current) => {
      const text = change(current);
      ownEditRef.current = { droppedId, text };
      return text;
    });
  const columnDrag = useColumnDrag({
    onMove: (from, to) => {
      edit(moveKanbanColumn(from, to));
    },
  });
  return { columnDrag, drag: useCardDrag(edit), edit, ownEditRef };
}
