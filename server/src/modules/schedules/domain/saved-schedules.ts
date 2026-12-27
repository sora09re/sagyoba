import { maxSchedules } from "#shared/schedules.ts";
import type { Schedule, ScheduleDraft } from "#shared/schedules.ts";
import type { WrittenAt } from "#shared/values.ts";

const toTiming = ({ date, days, interval, lastDay, state, time }: ScheduleDraft) =>
  JSON.stringify([date, days, interval?.minutes, interval?.until, lastDay, state, time]);

/**
 * 予定を足すか、書き換える。上限に達していたら足さない。画面では、その前に理由を出して止める。
 * 時刻などを変えたら、もう過ぎた時刻の分がすぐに動かないよう、今からの分だけを動かす。
 */
export const putSchedule = (
  schedules: readonly Schedule[],
  draft: ScheduleDraft,
  now: WrittenAt,
): readonly Schedule[] => {
  const current = schedules.find(({ id }) => id === draft.id);
  if (current === undefined) {
    return schedules.length < maxSchedules ? [...schedules, { ...draft, since: now }] : schedules;
  }
  const since = toTiming(current) === toTiming(draft) ? current.since : now;
  return schedules.map((schedule) => (schedule.id === draft.id ? { ...draft, since } : schedule));
};
