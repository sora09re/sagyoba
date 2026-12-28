import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { createClock } from "./clock";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime("2026-01-01T00:00:00.000Z");
});

afterEach(() => {
  vi.useRealTimers();
});

it("読む部品がいくつあっても、1つのタイマーで進み、だれも読まなくなったら止まる", () => {
  const clock = createClock();
  const first = vi.fn<() => void>();
  const second = vi.fn<() => void>();
  const stopFirst = clock.subscribe(first);
  const stopSecond = clock.subscribe(second);
  expect(vi.getTimerCount()).toBe(1);

  vi.advanceTimersByTime(30_000);
  expect(clock.read()).toBe("2026-01-01T00:00:30.000Z");
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);

  stopFirst();
  expect(vi.getTimerCount()).toBe(1);
  stopSecond();
  expect(vi.getTimerCount()).toBe(0);
});

it("止まっていた後に読み始めると、今の時刻に合わせる", () => {
  const clock = createClock();
  vi.setSystemTime("2026-01-01T01:00:00.000Z");
  const stop = clock.subscribe(() => {});
  expect(clock.read()).toBe("2026-01-01T01:00:00.000Z");
  stop();
});
