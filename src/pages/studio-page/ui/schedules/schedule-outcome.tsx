import { Check, CircleSlash, LoaderCircle, X } from "lucide-react";
import type { RunOutcome, ScheduleRun } from "#shared/schedules.ts";
import { t } from "@/shared/lib/i18n";
import { toOutcomeLabel } from "./schedule-labels";

const icons = {
  failed: X,
  finished: Check,
  interrupted: X,
  running: LoaderCircle,
  stopped: CircleSlash,
} satisfies Record<RunOutcome["kind"], typeof Check>;

/** どう終わったかの札。isLast は、予定に付けて、前回の結果として出すとき。 */
export function ScheduleOutcome({
  isLast = false,
  run,
}: {
  readonly isLast?: boolean;
  readonly run: ScheduleRun;
}) {
  const { kind } = run.outcome;
  const Icon = icons[kind];
  return (
    <span className="schedule-outcome" data-outcome={kind}>
      <Icon aria-hidden="true" size={12} />
      {isLast && kind !== "running" && <span>{t("前回")}</span>}
      {toOutcomeLabel(run)}
    </span>
  );
}
