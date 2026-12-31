/** 並びを、前のものが終わってから次へ進める。 */
export async function forEachInOrder<T>(
  items: Iterable<T>,
  run: (item: T) => Promise<void> | void,
): Promise<void> {
  for (const item of items) {
    // oxlint-disable-next-line no-await-in-loop -- 順に動かすための、ここだけの待ち。
    await run(item);
  }
}

/** 条件を満たす最初のものを、前から順に探す。 */
export async function findInOrder<T>(
  items: Iterable<T>,
  matches: (item: T) => Promise<boolean> | boolean,
): Promise<T | undefined> {
  for (const item of items) {
    // oxlint-disable-next-line no-await-in-loop -- 順に動かすための、ここだけの待ち。
    if (await matches(item)) {
      return item;
    }
  }
  return undefined;
}

/** 条件が続くあいだ、前の回が終わってから次を動かす。 */
export async function whileInOrder(
  shouldContinue: () => Promise<boolean> | boolean,
  run: () => Promise<void>,
): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- 順に動かすための、ここだけの待ち。
  while (await shouldContinue()) {
    // oxlint-disable-next-line no-await-in-loop -- 順に動かすための、ここだけの待ち。
    await run();
  }
}

type LoopStep<T> = { readonly done: false } | { readonly done: true; readonly value: T };

/** 終わるまで、前の回が終わってから次を動かす。 */
export async function loopInOrder<T>(step: () => Promise<LoopStep<T>>): Promise<T> {
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- 順に動かすための、ここだけの待ち。
    const result = await step();
    if (result.done) {
      return result.value;
    }
  }
}
