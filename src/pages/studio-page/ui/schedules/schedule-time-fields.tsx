import { Button, Chip, NativeSelect, SegmentedControl, Text, TextInput } from "@mantine/core";
import { intervalMinutes } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { isPastTime, toCountPerDay, toFirstDate, type ScheduleInput } from "./schedule-draft";
import { everyDay, toIntervalLabel, toRepeat, weekdayChoices, workdays } from "./schedule-labels";

type FieldsProps = {
  readonly input: ScheduleInput;
  readonly onChange: (changes: Partial<ScheduleInput>) => void;
};

/** いつ動かすか。1回だけか、1日に1回か、決めた時間のあいだくり返すか。 */
export function ScheduleTimeFields({ input, onChange }: FieldsProps) {
  const { date, repeat, time } = input;
  return (
    <>
      <SegmentedControl
        aria-label={t("実行する回数")}
        data={[
          { label: t("1回だけ"), value: "once" },
          { label: t("1日に1回"), value: "daily" },
          { label: t("くり返す"), value: "interval" },
        ]}
        value={repeat}
        onChange={(value) => {
          onChange(
            value === "once" && date === ""
              ? { date: toFirstDate(time), repeat: value }
              : { repeat: value },
          );
        }}
      />
      {repeat === "once" ? (
        <OnceFields input={input} onChange={onChange} />
      ) : (
        <>
          <DayFields input={input} onChange={onChange} />
          {repeat === "interval" && <IntervalFields input={input} onChange={onChange} />}
          <LastDayFields input={input} onChange={onChange} />
        </>
      )}
    </>
  );
}

function OnceFields({ input: { date, time }, onChange }: FieldsProps) {
  const isPast = isPastTime(date, time);
  return (
    <div className="schedule-fields">
      <TextInput
        label={t("日付")}
        type="date"
        value={date}
        onChange={({ currentTarget: { value } }) => {
          onChange({ date: value });
        }}
      />
      <TimeInput
        error={isPast && t("今より後の日時にしてください")}
        label={t("時刻")}
        value={time}
        onTime={(value) => {
          onChange({ time: value });
        }}
      />
    </div>
  );
}

/** 1日に1回の時刻と、終了日。 */
function LastDayFields({ input: { lastDay, repeat, time }, onChange }: FieldsProps) {
  return (
    <div className="schedule-fields">
      {repeat === "daily" && (
        <TimeInput
          label={t("時刻")}
          value={time}
          onTime={(value) => {
            onChange({ time: value });
          }}
        />
      )}
      <TextInput
        label={t("終了日（任意）")}
        type="date"
        value={lastDay}
        onChange={({ currentTarget: { value } }) => {
          onChange({ lastDay: value });
        }}
      />
    </div>
  );
}

function TimeInput({
  error,
  label,
  onTime,
  value,
}: {
  readonly error?: string | false;
  readonly label: string;
  readonly onTime: (time: string) => void;
  readonly value: string;
}) {
  return (
    <TextInput
      error={error}
      label={label}
      type="time"
      value={value}
      onChange={({ currentTarget }) => {
        onTime(currentTarget.value);
      }}
    />
  );
}

function IntervalFields({ input: { minutes, time, until }, onChange }: FieldsProps) {
  const isReversed = time !== "" && until !== "" && until < time;
  const count = toCountPerDay({ minutes, time, until });
  return (
    <>
      <div className="schedule-fields">
        <NativeSelect
          data={intervalMinutes.map((choice) => ({
            label: toIntervalLabel(choice),
            value: String(choice),
          }))}
          label={t("間隔")}
          value={String(minutes)}
          onChange={({ currentTarget: { value } }) => {
            onChange({ minutes: Number(value) });
          }}
        />
        <TimeInput
          label={t("開始時刻")}
          value={time}
          onTime={(value) => {
            onChange({ time: value });
          }}
        />
        <TimeInput
          error={isReversed && t("開始時刻より後にしてください")}
          label={t("終了時刻")}
          value={until}
          onTime={(value) => {
            onChange({ until: value });
          }}
        />
      </div>
      {count > 0 && (
        <Text c="dimmed" size="xs">
          {t("1日に{0}回 AI を実行し、その分の利用枠を使います。", count)}
        </Text>
      )}
    </>
  );
}

function DayFields({ input: { days }, onChange }: FieldsProps) {
  const repeat = toRepeat(days);
  return (
    <fieldset className="schedule-days">
      <legend>{t("曜日")}</legend>
      {weekdayChoices.map(({ day, label }) => (
        <Chip
          key={day}
          checked={days.includes(day)}
          size="sm"
          onChange={(isChecked) => {
            const others = days.filter((chosen) => chosen !== day);
            onChange({ days: isChecked ? [...others, day] : others });
          }}
        >
          {label}
        </Chip>
      ))}
      <Button
        aria-pressed={repeat === "daily"}
        size="compact-sm"
        variant="subtle"
        onClick={() => {
          onChange({ days: everyDay });
        }}
      >
        {t("毎日")}
      </Button>
      <Button
        aria-pressed={repeat === "workdays"}
        size="compact-sm"
        variant="subtle"
        onClick={() => {
          onChange({ days: workdays });
        }}
      >
        {t("平日")}
      </Button>
    </fieldset>
  );
}
