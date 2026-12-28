import { Button } from "@mantine/core";
import { t } from "@/shared/lib/i18n";

/** 消したことの知らせ。押したボタンが消えるので、「元に戻す」へフォーカスを移す。 */
export function DeletedComment({
  canSend,
  label,
  onRestore,
}: {
  readonly canSend: boolean;
  readonly label: string;
  readonly onRestore: () => void;
}) {
  return (
    <div className="comment-deleted">
      <output>{label}</output>
      <Button
        ref={focusOnMount}
        disabled={!canSend}
        size="compact-sm"
        variant="default"
        onClick={onRestore}
      >
        {t("元に戻す")}
      </Button>
    </div>
  );
}

function focusOnMount(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
}
