/** 左で開いたファイルの順番。index が、今見ている所。 */
export type FileTrail = {
  readonly ids: readonly string[];
  readonly index: number;
};

const maxCount = 50;

export const emptyFileTrail: FileTrail = { ids: [], index: -1 };

/** 開いたものを、今の所の後ろに足す。戻った後に別のものを開いたら、その先は忘れる。 */
export function addToTrail(trail: FileTrail, id: string): FileTrail {
  if (trail.ids[trail.index] === id) return trail;
  const ids = [...trail.ids.slice(0, trail.index + 1), id].slice(-maxCount);
  return { ids, index: ids.length - 1 };
}

/** 前か次に開くものの場所。消したファイルと、今と同じファイルは飛ばす。なければ undefined。 */
export function findInTrail(
  { ids, index }: FileTrail,
  step: -1 | 1,
  canOpen: (id: string) => boolean,
): number | undefined {
  for (let next = index + step; next >= 0 && next < ids.length; next += step)
    if (ids[next] !== ids[index] && canOpen(ids[next])) return next;
  return undefined;
}
