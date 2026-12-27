import { useState, type DragEvent } from "react";

export type ColumnDrag = ReturnType<typeof useColumnDrag>;

type ColumnDragInput = {
  /** 左から数えて、動かさない列の数。 */
  readonly fixedCount?: number;
  readonly onMove: (fromIndex: number, toIndex: number) => void;
};

/**
 * 列の見出しをドラッグして、列を並べ替える。
 * 列か、その見出しに data-column-index を付けておく。
 */
export function useColumnDrag({ fixedCount = 0, onMove }: ColumnDragInput) {
  const [draggedIndex, setDraggedIndex] = useState<number>();
  /** 離したときに、この列の前に入る。列の数と同じなら、最後に入る。 */
  const [dropIndex, setDropIndex] = useState<number>();
  const end = () => {
    setDraggedIndex(undefined);
    setDropIndex(undefined);
  };

  return {
    draggedIndex,
    /** 列を並べる所に付ける。列の間や、最後の列の右で離しても動かせる。 */
    boardProps: {
      onDragLeave: ({ currentTarget, relatedTarget }: DragEvent<HTMLElement>) => {
        const isInside = relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
        if (!isInside) setDropIndex(undefined);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        // カードや、ほかから持ってきたものは、ここでは受け取らない。
        if (draggedIndex === undefined) return;
        event.preventDefault();
        setDropIndex(Math.max(fixedCount, findDropIndex(event.currentTarget, event.clientX)));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (draggedIndex === undefined) return;
        event.preventDefault();
        const to = Math.max(fixedCount, findDropIndex(event.currentTarget, event.clientX));
        // 動かす列が抜ける分、右へ動かすときは1つ減らす。
        onMove(draggedIndex, to > draggedIndex ? to - 1 : to);
        end();
      },
    },
    /** 離したときに入る所の線を、列のどちらに出すか。今と同じ所なら出さない。 */
    toDropSide: (index: number, columnCount: number): "after" | "before" | undefined => {
      if (draggedIndex === undefined || dropIndex === undefined) return undefined;
      if (dropIndex === draggedIndex || dropIndex === draggedIndex + 1) return undefined;
      if (dropIndex === index) return "before";
      return dropIndex === columnCount && index === columnCount - 1 ? "after" : undefined;
    },
    toHeaderProps: (index: number, title: string) => ({
      draggable: index >= fixedCount,
      onDragEnd: end,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        // 見出しから開いたメニューの中で始まったドラッグも届くが、列は動かさない。
        if (event.target instanceof Node && !event.currentTarget.contains(event.target)) return;
        // 名前の入力欄で文を選んでいるときは、列を動かさない。
        if (event.currentTarget.querySelector("input") !== null) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", title);
        const column = event.currentTarget.closest("[data-column-index]");
        if (column !== null) {
          const { left, top } = column.getBoundingClientRect();
          event.dataTransfer.setDragImage(column, event.clientX - left, event.clientY - top);
        }
        setDraggedIndex(index);
      },
    }),
  };
}

/** その位置より右に真ん中がある、最初の列。なければ列の数。 */
function findDropIndex(board: HTMLElement, x: number): number {
  const columns = [...board.querySelectorAll<HTMLElement>("[data-column-index]")];
  const index = columns.findIndex((column) => {
    const { left, width } = column.getBoundingClientRect();
    return x < left + width / 2;
  });
  return index === -1 ? columns.length : index;
}
