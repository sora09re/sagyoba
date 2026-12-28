import { describe, expect, it } from "vite-plus/test";
import { getNextOrder, swapAdjacentOrder } from "./ordered-items";

const items = [
  { id: "last", order: 90, label: "Last" },
  { id: "first", order: 10, label: "First" },
  { id: "middle", order: 30, label: "Middle" },
] as const;

describe("ordered items", () => {
  it("swaps adjacent orders without sorting the array or changing other fields", () => {
    const result = swapAdjacentOrder(items, "middle", -1);

    expect(result).toEqual([
      { id: "last", order: 90, label: "Last" },
      { id: "first", order: 30, label: "First" },
      { id: "middle", order: 10, label: "Middle" },
    ]);
    expect(result[0]).toBe(items[0]);
    expect(items.map((item) => item.order)).toEqual([90, 10, 30]);
  });

  it("moves toward a larger order without renumbering gaps", () => {
    expect(swapAdjacentOrder(items, "middle", 1).map((item) => item.order)).toEqual([30, 10, 90]);
  });

  it.each([
    ["first", -1],
    ["last", 1],
    ["missing", -1],
    ["missing", 1],
  ] as const)("preserves the array when %s cannot move by %i", (id, offset) => {
    expect(swapAdjacentOrder(items, id, offset)).toBe(items);
  });

  it("preserves empty and single-item collections", () => {
    const empty: readonly { readonly id: string; readonly order: number }[] = [];
    const single = [items[0]];
    expect(swapAdjacentOrder(empty, "missing", 1)).toBe(empty);
    expect(swapAdjacentOrder(single, "last", -1)).toBe(single);
    expect(swapAdjacentOrder(single, "last", 1)).toBe(single);
  });

  it("chooses an order after the maximum, starting at one", () => {
    expect(getNextOrder([])).toBe(1);
    expect(getNextOrder(items)).toBe(91);
  });
});
