import type { KanbanCard, KanbanColumn } from "../../../../entities/kanban";

type Place = {
  readonly card: KanbanCard;
  readonly cardIndex: number;
  readonly columnIndex: number;
  readonly columnTitle: string;
};

export type KanbanChanges = {
  /** 新しくできたカード。 */
  readonly added: ReadonlySet<string>;
  /** できた・列を移った・文やチェックが変わったカード。ほかのカードに押されて動いただけなら入らない。 */
  readonly changed: ReadonlySet<string>;
  readonly removed: ReadonlySet<string>;
};

/** 前のボードと比べて、どのカードが変わったか。 */
export function findKanbanChanges(
  before: readonly KanbanColumn[],
  after: readonly KanbanColumn[],
): KanbanChanges {
  const old = toPlaces(before);
  const next = toPlaces(after);
  const gone = [...old].filter(([id]) => !next.has(id));
  const created = [...next].filter(([id]) => !old.has(id));
  const changed = [...next].filter(([id, place]) => {
    const previous = old.get(id);
    return previous === undefined || isMoved(previous, place) || isRewritten(previous, place);
  });
  return {
    added: toIds(created.filter(([, place]) => !isRetitled(place, gone))),
    changed: toIds(changed),
    removed: toIds(gone.filter(([, place]) => !isRetitled(place, created))),
  };
}

function toPlaces(columns: readonly KanbanColumn[]): ReadonlyMap<string, Place> {
  return new Map(
    columns.flatMap(({ cards, title }, columnIndex) =>
      cards.map((card, cardIndex) => [
        card.id,
        { card, cardIndex, columnIndex, columnTitle: title },
      ]),
    ),
  );
}

/**
 * 1行目を変えたカードは ID も変わる。同じ所で入れ替わっていれば、消えて増えたのではなく、文が変わったとみなす。
 */
function isRetitled(place: Place, others: readonly (readonly [string, Place])[]): boolean {
  return others.some(([, other]) => isSamePlace(place, other));
}

function isSamePlace(left: Place, right: Place): boolean {
  return left.columnIndex === right.columnIndex && left.cardIndex === right.cardIndex;
}

/** 列を足したり、名前を変えたりしただけでは、移ったことにしない。 */
function isMoved(before: Place, after: Place): boolean {
  return before.columnIndex !== after.columnIndex && before.columnTitle !== after.columnTitle;
}

function isRewritten({ card: before }: Place, { card: after }: Place): boolean {
  return before.isDone !== after.isDone || before.note !== after.note;
}

function toIds(places: readonly (readonly [string, Place])[]): ReadonlySet<string> {
  return new Set(places.map(([id]) => id));
}
