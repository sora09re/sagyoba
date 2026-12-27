export function createAvailableId(prefix: string, existingIds: readonly string[]): string {
  const existingIdSet = new Set(existingIds);
  let index = 1;
  let id = `${prefix}_${index}`;

  while (existingIdSet.has(id)) {
    index += 1;
    id = `${prefix}_${index}`;
  }

  return id;
}
