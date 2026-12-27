export function byOrder(
  left: { readonly order: number },
  right: { readonly order: number },
): number {
  return left.order - right.order;
}

export function getNextOrder(items: readonly { readonly order: number }[]): number {
  return Math.max(0, ...items.map((item) => item.order)) + 1;
}

export function swapAdjacentOrder<T extends { readonly id: string; readonly order: number }>(
  items: readonly T[],
  id: string,
  offset: -1 | 1,
): readonly T[] {
  const orderedItems = items.toSorted(byOrder);
  const index = orderedItems.findIndex((item) => item.id === id);
  const current = orderedItems[index];
  const adjacent = orderedItems[index + offset];

  if (current === undefined || adjacent === undefined) {
    return items;
  }

  return items.map((item) => {
    if (item.id === current.id) {
      return { ...item, order: adjacent.order };
    }

    if (item.id === adjacent.id) {
      return { ...item, order: current.order };
    }

    return item;
  });
}
