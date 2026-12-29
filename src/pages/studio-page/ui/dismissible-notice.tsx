import { ActionIcon } from "@mantine/core";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../../../shared/lib/i18n";
import { useSwipeAway } from "../../../shared/lib/pointer";

type DismissibleNoticeProps = {
  readonly children: ReactNode;
  readonly onDismiss: () => void;
};

/** 待たずに消せる知らせ。× を押すか、指で払うと消える。 */
export function DismissibleNotice({ children, onDismiss }: DismissibleNoticeProps) {
  const swipe = useSwipeAway(onDismiss);
  return (
    <output className="file-sync-notice file-sync-notice-dismissible" {...swipe}>
      {children}
      <ActionIcon
        aria-label={t("通知を閉じる")}
        className="file-sync-notice-close"
        color="gray"
        variant="subtle"
        onClick={onDismiss}
      >
        <X size={16} />
      </ActionIcon>
    </output>
  );
}
