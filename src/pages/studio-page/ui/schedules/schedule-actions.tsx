import { ActionIcon, Menu, Switch } from "@mantine/core";
import { Copy, Ellipsis, Pencil, Play, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Schedule, ScheduleChange } from "#shared/schedules.ts";
import { t } from "@/shared/lib/i18n";

type ScheduleActionsProps = {
  /** 上限に達していて、複製できない。 */
  readonly isFull: boolean;
  readonly isRunning: boolean;
  /** 最後に動いた記録の ID。 */
  readonly lastRun: string | undefined;
  readonly onChange: (change: ScheduleChange) => void;
  /** 確かめる文を出す。 */
  readonly onDelete: () => void;
  readonly onDuplicate: (schedule: Schedule) => void;
  readonly onEdit: (schedule: Schedule) => void;
  readonly schedule: Schedule;
};

/** 予定の右に並べるボタン。たまにしか使わないものは、メニューに入れる。 */
export function ScheduleActions({
  isFull,
  isRunning,
  lastRun,
  onChange,
  onDelete,
  onDuplicate,
  onEdit,
  schedule,
}: ScheduleActionsProps) {
  const { state, title } = schedule;
  return (
    <div className="schedule-actions">
      {!isRunning && <RunButton lastRun={lastRun} schedule={schedule} onChange={onChange} />}
      <ActionIcon
        aria-label={t("「{0}」を編集", title)}
        color="gray"
        size={32}
        title={t("編集")}
        variant="subtle"
        onClick={() => {
          onEdit(schedule);
        }}
      >
        <Pencil size={16} />
      </ActionIcon>
      <Menu position="bottom-end" shadow="md">
        <Menu.Target>
          <ActionIcon
            aria-label={t("「{0}」の操作", title)}
            color="gray"
            size={32}
            variant="subtle"
          >
            <Ellipsis size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            disabled={isFull}
            leftSection={<Copy size={14} />}
            onClick={() => {
              onDuplicate(schedule);
            }}
          >
            {t("複製")}
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<Trash2 size={14} />}
            onClick={() => {
              onDelete();
            }}
          >
            {t("削除")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <Switch
        aria-label={t("「{0}」を有効にする", title)}
        checked={state === "on"}
        onChange={({ currentTarget: { checked } }) => {
          onChange({
            action: "save",
            schedule: Object.assign({}, schedule, { state: checked ? "on" : "off" } as const),
          });
        }}
      />
    </div>
  );
}

/** 今すぐ実行する。 */
function RunButton({
  lastRun = "",
  onChange,
  schedule: { id, title },
}: Pick<ScheduleActionsProps, "onChange"> & {
  readonly lastRun: string | undefined;
  readonly schedule: Schedule;
}) {
  // 動き始めて記録が増えるまで、続けて押せないようにする。
  const [lastRunWhenStarted, setLastRunWhenStarted] = useState<string>();
  return (
    <ActionIcon
      aria-label={t("「{0}」を今すぐ実行", title)}
      loading={lastRunWhenStarted === lastRun}
      size={32}
      title={t("今すぐ実行")}
      variant="subtle"
      onClick={() => {
        setLastRunWhenStarted(lastRun);
        onChange({ action: "run", id });
      }}
    >
      <Play size={16} />
    </ActionIcon>
  );
}
