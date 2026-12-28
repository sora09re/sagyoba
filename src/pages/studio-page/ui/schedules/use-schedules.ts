import { useState } from "react";
import type { ScheduleBoard } from "#shared/schedules.ts";
import { t } from "@/shared/lib/i18n";
import { alertReply } from "../../model/comments/reply-alerts";
import { toResultText, useUnseenRuns } from "../../model/schedules/ended-runs";
import type { RunArrivals } from "../../model/schedules/run-arrivals";
import { useNewlyEndedRuns } from "../../model/schedules/use-newly-ended-runs";
import type { SchedulesTab } from "./schedule-overview";

/** 予定の画面を開くことと、終わった予定の知らせ。board は、つながるまで undefined。 */
export function useSchedules(board: ScheduleBoard | undefined, runArrivals: RunArrivals) {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<SchedulesTab>("schedules");
  const runs = board?.runs ?? [];
  const unseen = useUnseenRuns(runs);
  const openTab = (opened: SchedulesTab) => {
    setTab(opened);
    setIsOpen(true);
  };
  const openResults = () => {
    openTab("results");
  };

  useNewlyEndedRuns(runArrivals, ([run]) => {
    // 画面が出ていれば、どちらのタブでも終わったことが分かるので、知らせない。
    if (run === undefined || (isOpen && document.visibilityState === "visible")) return;
    const { id, outcome, title } = run;
    alertReply({
      body: toResultText(outcome)?.slice(0, 200) ?? "",
      onOpen: openResults,
      tag: id,
      title:
        outcome.kind === "finished"
          ? t("「{0}」の実行が終わりました", title)
          : t("「{0}」を最後まで実行できませんでした", title),
    });
  });

  return {
    close: () => {
      setIsOpen(false);
    },
    isOpen,
    isRunning: runs.some(({ outcome }) => outcome.kind === "running"),
    onChangeTab: setTab,
    open: () => {
      openTab("schedules");
    },
    /** 知らせから開くときは、結果をすぐ見せる。 */
    openResults,
    tab,
    /** 結果をまだ見ていないもの。 */
    unseen,
  };
}
