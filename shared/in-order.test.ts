import { describe, expect, it } from "vite-plus/test";

import { findInOrder, forEachInOrder, loopInOrder, whileInOrder } from "./in-order.ts";

describe("in-order", () => {
  it("runs each item after the previous one finishes", async () => {
    const seen: number[] = [];
    await forEachInOrder([1, 2, 3], (item) => {
      seen.push(item);
    });
    expect(seen).toEqual([1, 2, 3]);
  });

  it("stops at the first matching item", async () => {
    const seen: number[] = [];
    await expect(
      findInOrder([1, 2, 3], (item) => {
        seen.push(item);
        return item === 2;
      }),
    ).resolves.toBe(2);
    expect(seen).toEqual([1, 2]);
  });

  it("keeps looping while the condition holds", async () => {
    let count = 0;
    await whileInOrder(
      () => count < 2,
      () => {
        count += 1;
        return Promise.resolve();
      },
    );
    expect(count).toBe(2);
  });

  it("returns when a loop step says it is done", async () => {
    const steps = [
      Promise.resolve({ done: false as const }),
      Promise.resolve({ done: true as const, value: "ok" }),
    ];
    await expect(loopInOrder(() => steps.shift()!)).resolves.toBe("ok");
  });
});
