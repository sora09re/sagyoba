import { CloseButton } from "@mantine/core";
import { t } from "@/shared/lib/i18n";

/** 画像を貼れなかった理由。 */
export function NoteProblem({
  onClose,
  text,
}: {
  readonly onClose: () => void;
  readonly text: string;
}) {
  return (
    <div className="note-problem" role="alert">
      {text}
      <CloseButton aria-label={t("閉じる")} size="sm" onClick={onClose} />
    </div>
  );
}
