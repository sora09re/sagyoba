import { Button } from "@mantine/core";
import { MessageSquarePlus, SlidersHorizontal } from "lucide-react";
import { t } from "@/shared/lib/i18n";

type ElementPromptProps = {
  readonly anchorId: string;
  /** コメントを使えない所では undefined。 */
  readonly onComment: (() => void) | undefined;
  /** 編集できるものを選んでいなければ undefined。 */
  readonly onEdit: (() => void) | undefined;
};

/** 選んだ箱や線のそばに出す、編集とコメントのボタン。 */
export function ElementPrompt({ anchorId, onComment, onEdit }: ElementPromptProps) {
  return (
    <div className="element-prompt" data-anchor={anchorId} data-follow="button">
      {onEdit !== undefined && (
        <Button
          aria-label={t("選んだものを編集する")}
          leftSection={<SlidersHorizontal size={14} />}
          size="compact-sm"
          title={t("選んだものを編集する")}
          variant="default"
          onClick={onEdit}
        >
          {t("編集")}
        </Button>
      )}
      {onComment !== undefined && (
        <Button
          aria-label={t("選択した場所にコメントする")}
          leftSection={<MessageSquarePlus size={14} />}
          size="compact-sm"
          title={t("選択した場所にコメントする")}
          onClick={onComment}
        >
          {t("コメント")}
        </Button>
      )}
    </div>
  );
}
