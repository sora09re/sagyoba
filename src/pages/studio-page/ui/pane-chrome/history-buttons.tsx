import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Tooltip } from "@mantine/core";
import { RotateCcw, RotateCw } from "lucide-react";
import { use } from "react";
import { HistoryControlsContext } from "./history-controls-context";

const noHistory = undefined;

/** キャンバスの操作バーと、画面の上の帯に置く、元に戻す・やり直す。 */
export function HistoryButtons({ size = "xl" }: { readonly size?: "md" | "xl" }) {
  const iconSize = size === "xl" ? 20 : 16;
  // 画面の上の帯では、ほかのボタンとそろえて枠を出さない。
  const look = size === "xl" ? { variant: "default" } : { color: "gray", variant: "subtle" };
  const history = use(HistoryControlsContext);
  return history === undefined ? (
    noHistory
  ) : (
    <>
      <Tooltip label={t("元に戻す（⌘/Ctrl+Z）")}>
        <ActionIcon
          aria-label={t("元に戻す")}
          disabled={!history.canUndo}
          size={size}
          {...look}
          onClick={history.onUndo}
        >
          <RotateCcw size={iconSize} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("やり直す（⌘/Ctrl+Shift+Z）")}>
        <ActionIcon
          aria-label={t("やり直す")}
          disabled={!history.canRedo}
          size={size}
          {...look}
          onClick={history.onRedo}
        >
          <RotateCw size={iconSize} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}
