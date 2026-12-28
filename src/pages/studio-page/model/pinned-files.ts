import { createStoredSet } from "../../../shared/lib/storage";

const pinned = createStoredSet("sagyoba.pinned-diagrams", 500);

/** 一覧の一番上に留めたファイルの ID。 */
export const usePinnedFiles = pinned.use;

export function setPinned(id: string, isPinned: boolean): void {
  const next = new Set(pinned.read());
  if (isPinned) next.add(id);
  else next.delete(id);
  pinned.write(next);
}

/** 留めたものを先に並べる。それぞれの中の順番は変えない。 */
export function toPinnedFirst<T extends { readonly id: string }>(
  studioFiles: readonly T[],
  pinnedIds: ReadonlySet<string>,
): readonly T[] {
  return [
    ...studioFiles.filter(({ id }) => pinnedIds.has(id)),
    ...studioFiles.filter(({ id }) => !pinnedIds.has(id)),
  ];
}
