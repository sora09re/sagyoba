import { useSyncExternalStore } from "react";
import { WrittenAtSchema, type WrittenAt } from "#shared/values.ts";

const clockMilliseconds = 30_000;

/** 定期的に進む今の時刻。読んでいる部品がいくつあっても、タイマーは1つにする。 */
export function createClock() {
  const listeners = new Set<() => void>();
  let now = readNow();
  let timer: ReturnType<typeof setInterval> | undefined;
  const tick = () => {
    now = readNow();
    for (const listener of listeners) listener();
  };

  return {
    read: () => now,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (timer === undefined) {
        // だれも読んでいないあいだは止まっているので、読み始めに合わせる。
        now = readNow();
        timer = setInterval(tick, clockMilliseconds);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        clearInterval(timer);
        timer = undefined;
      };
    },
  };
}

const clock = createClock();

/** 止まった AI の印が残らないよう、定期的に見直す今の時刻。 */
export function useNow(): WrittenAt {
  return useSyncExternalStore(clock.subscribe, clock.read);
}

function readNow(): WrittenAt {
  return WrittenAtSchema.parse(new Date().toISOString());
}
