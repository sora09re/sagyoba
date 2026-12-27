import type { AppVersion } from "#shared/values.ts";

const toNumbers = (version: AppVersion) => version.split(".").map(Number);

/** 数として比べる。0.1.10 は 0.1.9 より新しい。 */
export const isNewer = (candidate: AppVersion, current: AppVersion): boolean => {
  const currentNumbers = toNumbers(current);
  const difference = toNumbers(candidate)
    .map((number, index) => number - (currentNumbers[index] ?? 0))
    .find((gap) => gap !== 0);
  return difference !== undefined && difference > 0;
};
