import { t } from "../../../shared/lib/i18n";
import { TimedNotice } from "../../../shared/ui/controls";

type DeletedItemNoticeProps = {
  readonly message: string;
  readonly onExpire: () => void;
  readonly onRestore: () => void;
};

/** 図や、図の中のものを消した知らせ。 */
export function DeletedItemNotice({ message, onExpire, onRestore }: DeletedItemNoticeProps) {
  return (
    <TimedNotice
      actionLabel={t("元に戻す")}
      message={message}
      onAction={onRestore}
      onExpire={onExpire}
    />
  );
}
