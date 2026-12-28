import type { RunOutcome, ScheduleRun } from "#shared/schedules.ts";
import { createStoredSet } from "../../../../shared/lib/storage";

const seen = createStoredSet("sagyoba.seen-schedule-runs", 500);

/** 終わっていて、結果をまだ見ていない記録。 */
export function useUnseenRuns(runs: readonly ScheduleRun[]): readonly ScheduleRun[] {
  const seenIds = seen.use();
  return toEndedRuns(runs).filter(({ id }) => !seenIds.has(id));
}

export function markRunsSeen(runs: readonly ScheduleRun[]): void {
  const added = runs.filter(({ id }) => !seen.read().has(id));
  if (added.length > 0) seen.write(new Set([...seen.read(), ...added.map(({ id }) => id)]));
}

/** もう動いていない記録。 */
export function toEndedRuns(runs: readonly ScheduleRun[]): readonly ScheduleRun[] {
  return runs.filter(({ outcome }) => outcome.kind !== "running");
}

/** 結果の中身を短く表す文。なければ undefined。 */
export function toResultText(outcome: RunOutcome): string | undefined {
  if (outcome.kind === "finished") return outcome.text;
  return outcome.kind === "failed" ? outcome.reason : undefined;
}
