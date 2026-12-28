import { useState, type DragEvent } from "react";
import { moveKanbanCard, type KanbanEdit } from "../../../../entities/kanban";

/** カードを離したときに入る所。beforeId がなければ、列の終わり。 */
type DropPlace = { readonly beforeId: string | undefined; readonly columnIndex: number };

export type CardDrag = ReturnType<typeof useCardDrag>;

/** カードをドラッグして、列の間や列の中で動かす。 */
export function useCardDrag(onDrop: (edit: KanbanEdit, cardId: string) => void) {
  const [draggedId, setDraggedId] = useState<string>();
  const [place, setPlace] = useState<DropPlace>();
  const end = () => {
    setDraggedId(undefined);
    setPlace(undefined);
  };

  return {
    draggedId,
    place,
    toCardProps: (id: string, title: string) => ({
      draggable: true,
      onDragEnd: end,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", title);
        setDraggedId(id);
      },
    }),
    toColumnProps: (columnIndex: number) => ({
      onDragLeave: ({ currentTarget, relatedTarget }: DragEvent<HTMLElement>) => {
        const isInside = relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
        if (!isInside) setPlace(undefined);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        // ほかから持ってきた文やファイルは受け取らない。
        if (draggedId === undefined) return;
        event.preventDefault();
        const beforeId = findCardBelow(event.currentTarget, event.clientY);
        if (place?.columnIndex !== columnIndex || place.beforeId !== beforeId) {
          setPlace({ beforeId, columnIndex });
        }
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (draggedId === undefined) return;
        event.preventDefault();
        const beforeId = findCardBelow(event.currentTarget, event.clientY);
        onDrop(moveKanbanCard(draggedId, columnIndex, beforeId), draggedId);
        end();
      },
    }),
  };
}

/** その高さより下に真ん中がある、最初のカード。 */
function findCardBelow(column: HTMLElement, y: number): string | undefined {
  return [...column.querySelectorAll<HTMLElement>("[data-card-id]")].find((card) => {
    const { height, top } = card.getBoundingClientRect();
    return y < top + height / 2;
  })?.dataset.cardId;
}
