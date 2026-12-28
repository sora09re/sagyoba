import { useState } from "react";
import type { Schedule, ScheduleChange, ScheduleRun } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { EmptyMessage } from "../../../../shared/ui/layout";
import { ConfirmButton, ConfirmQuestion } from "../../../../shared/ui/feedback";
import { ScheduleActions } from "./schedule-actions";
import { ScheduleDays } from "./schedule-days";
import { toNextLabel, toScheduleLabel } from "./schedule-labels";
import { ScheduleLimit } from "./schedule-limit";
import { ScheduleOutcome } from "./schedule-outcome";

type ScheduleListProps = {
  /** 上限に達していて、複製できない。 */
  readonly isFull: boolean;
  readonly onChange: (change: ScheduleChange) => void;
  readonly onDuplicate: (schedule: Schedule) => void;
  readonly onEdit: (schedule: Schedule) => void;
  readonly runs: readonly ScheduleRun[];
  readonly schedules: readonly Schedule[];
};

/** 予定の一覧。1日の流れとして読めるよう、時刻の早い順に並べる。 */
export function ScheduleList({
  isFull,
  onChange,
  onDuplicate,
  onEdit,
  runs,
  schedules,
}: ScheduleListProps) {
  if (schedules.length === 0) {
    return <EmptyMessage>{t("決めた時刻に、AI が作業します")}</EmptyMessage>;
  }
  return (
    <>
      {isFull && <ScheduleLimit />}
      <ul className="schedule-list">
        {schedules
          .toSorted((a, b) => a.time.localeCompare(b.time))
          .map((schedule) => (
            <ScheduleItem
              key={schedule.id}
              isFull={isFull}
              runs={runs.filter((run) => run.schedule === schedule.id)}
              schedule={schedule}
              onChange={onChange}
              onDuplicate={onDuplicate}
              onEdit={onEdit}
            />
          ))}
      </ul>
    </>
  );
}

function ScheduleItem({
  isFull,
  onChange,
  onDuplicate,
  onEdit,
  runs,
  schedule,
}: Omit<ScheduleListProps, "schedules"> & { readonly schedule: Schedule }) {
  const { id, state, time, title } = schedule;
  const [isDeleting, setIsDeleting] = useState(false);
  const isRunning = runs.some(({ outcome }) => outcome.kind === "running");
  const [lastRun] = runs;
  return (
    <li className="schedule" data-state={state}>
      <time className="schedule-time">{time}</time>
      <ScheduleText lastRun={lastRun} schedule={schedule} />
      <ScheduleActions
        isFull={isFull}
        isRunning={isRunning}
        lastRun={lastRun?.id}
        schedule={schedule}
        onChange={onChange}
        onDelete={() => {
          setIsDeleting(true);
        }}
        onDuplicate={onDuplicate}
        onEdit={onEdit}
      />
      {isRunning && (
        <div className="schedule-wide">
          <ConfirmButton
            accessibleLabel={t("「{0}」の実行を止める", title)}
            label={t("止める")}
            question={t("実行中の作業を中止しますか？")}
            onConfirm={() => {
              onChange({ action: "stop", id });
            }}
          />
        </div>
      )}
      {isDeleting && (
        <div className="schedule-wide">
          <ConfirmQuestion
            accessibleLabel={t("「{0}」を削除", title)}
            label={t("削除")}
            question={t("この予定を削除しますか？ これまでの実行結果は残ります。")}
            onCancel={() => {
              setIsDeleting(false);
            }}
            onConfirm={() => {
              setIsDeleting(false);
              onChange({ action: "delete", id });
            }}
          />
        </div>
      )}
    </li>
  );
}

function ScheduleText({
  lastRun,
  schedule,
}: {
  readonly lastRun: ScheduleRun | undefined;
  readonly schedule: Schedule;
}) {
  return (
    <div className="schedule-text">
      <strong>{schedule.title}</strong>
      <div className="schedule-facts">
        {schedule.date === undefined && <ScheduleDays days={schedule.days} />}
        <span>{toNextLabel(schedule)}</span>
        {lastRun !== undefined && <ScheduleOutcome isLast run={lastRun} />}
      </div>
      <span>{toScheduleLabel(schedule)}</span>
    </div>
  );
}
