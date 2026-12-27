import { useState, type DragEvent } from "react";
import type { RowPlace } from "../../../../entities/flowchart";

export type RowDrag = ReturnType<typeof useRowDrag>;

type RowDragInput = {
  readonly isEnabled: boolean;
  /** 選んだ行。その1つをドラッグすると、まとめて動く。 */
  readonly selectedIds: ReadonlySet<string>;
  readonly onMove: (rowId: string, place: RowPlace) => void;
};

/**
 * 行の見出しをドラッグして、行を並べ替える。
 * ドラッグ中に AI が行を足してもずれないよう、番号ではなく行の ID で覚える。
 */
export function useRowDrag({ isEnabled, onMove, selectedIds }: RowDragInput) {
  const [draggedId, setDraggedId] = useState<string>();
  /** 離したときに入る所。 */
  const [place, setPlace] = useState<RowPlace>();
  const draggedIds = toDraggedIds(draggedId, selectedIds);
  const end = () => {
    setDraggedId(undefined);
    setPlace(undefined);
  };

  return {
    /** 行を並べる所に付ける。 */
    bodyProps: {
      onDragLeave: ({ currentTarget, relatedTarget }: DragEvent<HTMLElement>) => {
        const isInside = relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
        if (!isInside) setPlace(undefined);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        // 列や、ほかから持ってきたものは、ここでは受け取らない。
        if (draggedId === undefined) return;
        event.preventDefault();
        const next = findPlace(event);
        // 同じ所にいるあいだは、描き直さない。
        setPlace((current) =>
          current?.rowId === next?.rowId && current?.side === next?.side ? current : next,
        );
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (draggedId === undefined) return;
        event.preventDefault();
        const next = findPlace(event);
        if (next !== undefined && !draggedIds.has(next.rowId)) onMove(draggedId, next);
        end();
      },
    },
    draggedIds,
    isEnabled,
    /** 離したときに入る所の線を、行のどちらに出すか。 */
    toDropSide: (rowId: string): RowPlace["side"] | undefined =>
      place?.rowId === rowId && !draggedIds.has(rowId) ? place.side : undefined,
    toHeaderProps: (rowId: string, name: string) => ({
      draggable: isEnabled,
      onDragEnd: end,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        // 見出しから開いたメニューの中で始まったドラッグも届くが、行は動かさない。
        if (event.target instanceof Node && !event.currentTarget.contains(event.target)) return;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", name);
        const row = event.currentTarget.closest("tr");
        if (row !== null) {
          const { left, top } = row.getBoundingClientRect();
          event.dataTransfer.setDragImage(row, event.clientX - left, event.clientY - top);
        }
        setDraggedId(rowId);
      },
    }),
  };
}

function toDraggedIds(
  draggedId: string | undefined,
  selectedIds: ReadonlySet<string>,
): ReadonlySet<string> {
  if (draggedId === undefined) return new Set();
  return selectedIds.has(draggedId) ? selectedIds : new Set([draggedId]);
}

/** 指している行の、上半分ならその上、下半分ならその下。 */
function findPlace({ clientY, target }: DragEvent<HTMLElement>): RowPlace | undefined {
  if (!(target instanceof Element)) return undefined;
  const row = target.closest<HTMLElement>("[data-card-id]");
  const rowId = row?.dataset.cardId;
  if (row === null || rowId === undefined) return undefined;
  const { height, top } = row.getBoundingClientRect();
  return { rowId, side: clientY < top + height / 2 ? "above" : "below" };
}
