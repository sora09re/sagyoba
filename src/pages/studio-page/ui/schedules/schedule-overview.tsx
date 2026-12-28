import { Badge, Button, Tabs } from "@mantine/core";
import { Plus } from "lucide-react";
import { useEffect, type ComponentProps } from "react";
import type { Schedule, ScheduleBoard, ScheduleChange } from "#shared/schedules.ts";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { t } from "@/shared/lib/i18n";
import { markRunsSeen, toEndedRuns, useUnseenRuns } from "../../model/schedules/ended-runs";
import { DelayedSection, type DelayedSectionProps } from "./delayed-section";
import { FolderPermission, ScheduleNotes } from "./run-folder";
import { ScheduleList } from "./schedule-list";
import { ScheduleRuns } from "./schedule-runs";

/** 予定を決める所と、動いた結果を読む所。 */
export type SchedulesTab = "results" | "schedules";

export type SchedulesProps = DelayedSectionProps & {
  readonly board: ScheduleBoard;
  readonly calls: AiCalls;
  readonly onChange: (change: ScheduleChange) => void;
  readonly onChangeFolder: (change: AiFolderChange) => void;
  /** ファイルを画面の中で開く。開けなければ false を返す。 */
  readonly onOpenFile: (name: string) => boolean;
  readonly onChangeTab: (tab: SchedulesTab) => void;
  readonly tab: SchedulesTab;
};

type ScheduleOverviewProps = SchedulesProps & {
  /** 予定の数が上限に達している。 */
  readonly isFull: boolean;
  readonly onAdd: () => void;
  readonly onDuplicate: (schedule: Schedule) => void;
  readonly onEdit: (schedule: Schedule) => void;
};

/** 予定と実行結果を、タブで分けて出す。 */
export function ScheduleOverview(props: ScheduleOverviewProps) {
  const {
    board: { runs },
    files,
    onChangeTab,
    onOpenFile,
    tab,
  } = props;
  const unseenCount = useUnseenRuns(runs).length;
  return (
    <Tabs
      className="schedule-tabs"
      // 結果は、タブを開いて初めて見たことになる。
      keepMounted={false}
      value={tab}
      onChange={(value) => {
        onChangeTab(value === "results" ? "results" : "schedules");
      }}
    >
      <Tabs.List grow mb="md">
        <Tabs.Tab value="schedules">{t("予定")}</Tabs.Tab>
        <Tabs.Tab
          aria-label={unseenCount > 0 ? t("実行結果（未読{0}件）", unseenCount) : t("実行結果")}
          rightSection={
            unseenCount > 0 && (
              <Badge circle size="xs">
                {unseenCount}
              </Badge>
            )
          }
          value="results"
        >
          {t("実行結果")}
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="schedules">
        <SchedulesTabContent {...props} />
      </Tabs.Panel>
      <Tabs.Panel value="results">
        <ResultsTabContent files={files} runs={runs} onOpenFile={onOpenFile} />
      </Tabs.Panel>
    </Tabs>
  );
}

function SchedulesTabContent({
  board: { runs, schedules },
  calls,
  delayedComments,
  files,
  isFull,
  onAdd,
  onChange,
  onChangeDelayedComment,
  onChangeFolder,
  onDuplicate,
  onEdit,
}: ScheduleOverviewProps) {
  const hasSchedules = schedules.length > 0;
  return (
    <div className="schedules">
      <FolderPermission calls={calls} onChangeFolder={onChangeFolder} />
      <ScheduleList
        isFull={isFull}
        runs={runs}
        schedules={schedules}
        onChange={onChange}
        onDuplicate={onDuplicate}
        onEdit={onEdit}
      />
      <Button
        className="schedule-add"
        data-first={!hasSchedules}
        disabled={isFull}
        leftSection={<Plus size={16} />}
        size="sm"
        onClick={onAdd}
      >
        {t("予定を作成")}
      </Button>
      <DelayedSection
        delayedComments={delayedComments}
        files={files}
        onChangeDelayedComment={onChangeDelayedComment}
      />
      <ScheduleNotes folder={calls.folder} />
    </div>
  );
}

/** 動いた結果。出ているあいだに見えた結果は、見たことにする。 */
function ResultsTabContent(props: ComponentProps<typeof ScheduleRuns>) {
  const { runs } = props;
  useEffect(() => {
    markRunsSeen(toEndedRuns(runs));
  }, [runs]);
  return <ScheduleRuns {...props} />;
}
