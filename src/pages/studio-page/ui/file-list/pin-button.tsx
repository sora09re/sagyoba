import { ActionIcon, Tooltip } from "@mantine/core";
import { Pin } from "lucide-react";
import { flushSync } from "react-dom";
import { t } from "../../../../shared/lib/i18n";
import { setPinned } from "../../model/workspace/pinned-files";

type PinButtonProps = {
  readonly id: string;
  readonly isPinned: boolean;
  readonly title: string;
};

/** 一覧の一番上に留めるボタン。 */
export function PinButton({ id, isPinned, title }: PinButtonProps) {
  return (
    <Tooltip label={isPinned ? t("ピン留めを外す") : t("ピン留めする")}>
      <ActionIcon
        aria-label={t("{0}をピン留め", title)}
        aria-pressed={isPinned}
        className="diagram-list-pin"
        data-pin={id}
        color={isPinned ? "teal" : "gray"}
        size={24}
        variant="subtle"
        onClick={({ currentTarget }) => {
          flushSync(() => {
            setPinned(id, !isPinned);
          });
          // 並べ替えで行が動くとフォーカスが外れるので、戻す。
          findPinButton(currentTarget, id)?.focus({ preventScroll: true });
        }}
      >
        <Pin fill={isPinned ? "currentColor" : "none"} size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

/** フォルダの中のものを留めると、行がフォルダの外に作り直されるので、新しいボタンを探す。 */
function findPinButton(button: HTMLElement, id: string): HTMLElement | undefined {
  if (button.isConnected) return button;
  return [...document.querySelectorAll<HTMLElement>("[data-pin]")].find(
    ({ dataset }) => dataset.pin === id,
  );
}
