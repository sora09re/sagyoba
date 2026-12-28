import { ActionIcon } from "@mantine/core";
import { Trash2 } from "lucide-react";
import { t } from "@/shared/lib/i18n";
import { toShortText } from "@/shared/ui/file-links";

/** 自分の返信を消すボタン。 */
export function DeleteReplyButton({
  onClick,
  text,
}: {
  readonly onClick: () => void;
  readonly text: string;
}) {
  return (
    <ActionIcon
      aria-label={t("返信「{0}」を削除", toShortText(text))}
      className="comment-message-delete"
      color="gray"
      size="sm"
      variant="subtle"
      onClick={onClick}
    >
      <Trash2 size={13} />
    </ActionIcon>
  );
}
