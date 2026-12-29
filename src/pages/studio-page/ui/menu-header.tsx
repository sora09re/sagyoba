import type { DelayedComment } from "#shared/delayed-comments.ts";
import { ActionIcon, Indicator, Title } from "@mantine/core";
import { CalendarClock, X } from "lucide-react";
import { t } from "../../../shared/lib/i18n";
import { AiStatus, type AiStatusProps } from "./ai-settings/ai-status";
import { AppCharacter } from "../../../shared/ui/controls";
import { NotificationMenu, type NotificationMenuProps } from "./notification-menu";
import { SettingsMenu, type AiSettingProps } from "./ai-settings/settings-menu";

export type MenuAiProps = AiStatusProps &
  AiSettingProps & { readonly delayedComments: readonly DelayedComment[] };

/** メニューの一番上。アプリの名前、通知、AI のスケジュール実行、設定、AI の様子。 */
export function MenuHeader({
  ai,
  notifications,
  onClose,
  schedules,
}: {
  readonly ai: MenuAiProps | undefined;
  readonly notifications: NotificationMenuProps;
  /** 上に重ねて出しているときに、閉じる。重ねていなければ undefined。 */
  readonly onClose: (() => void) | undefined;
  readonly schedules: { readonly isRunning: boolean; readonly open: () => void };
}) {
  return (
    <header className="menu-header" data-overlay={onClose !== undefined}>
      {onClose !== undefined && (
        <ActionIcon
          aria-label={t("メニューを隠す")}
          color="gray"
          size="md"
          variant="subtle"
          onClick={onClose}
        >
          <X size={18} />
        </ActionIcon>
      )}
      <Title className="app-title" order={1}>
        {onClose === undefined && <AppCharacter size={22} />}
        Sagyoba
      </Title>
      <NotificationMenu {...notifications} />
      {ai !== undefined && ai.calls.kinds.length + ai.delayedComments.length > 0 && (
        <Indicator processing color="orange" disabled={!schedules.isRunning} offset={5} size={8}>
          <ActionIcon
            aria-label={
              schedules.isRunning
                ? t("AI のスケジュール実行（実行中）")
                : t("AI のスケジュール実行")
            }
            color="gray"
            size="md"
            title={t("AI のスケジュール実行")}
            variant="subtle"
            onClick={schedules.open}
          >
            <CalendarClock size={18} />
          </ActionIcon>
        </Indicator>
      )}
      <SettingsMenu ai={ai} />
      {ai !== undefined && <AiStatus {...ai} />}
    </header>
  );
}
