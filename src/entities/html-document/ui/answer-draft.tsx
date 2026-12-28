import { Button } from "@mantine/core";
import { t } from "@/shared/lib/i18n";
import { showInvisible } from "#shared/show-invisible.ts";

/** 送る前に見せる回答。HTML に隠した文が、本人の言葉として AI に渡らないようにする。 */
export function AnswerDraft({
  onClose,
  onSend,
  text,
}: {
  readonly onClose: () => void;
  /** 送れないあいだは undefined。 */
  readonly onSend: ((text: string) => void) | undefined;
  readonly text: string;
}) {
  return (
    <section aria-label={t("AI に送る内容")} className="html-document-answers">
      <p>{t("この内容を送ります。書いた覚えのない文がないか、確かめてください。")}</p>
      <pre>{showInvisible(text)}</pre>
      <div>
        <Button
          disabled={onSend === undefined}
          size="compact-sm"
          onClick={() => {
            onSend?.(text);
            onClose();
          }}
        >
          {t("この内容で送る")}
        </Button>
        <Button size="compact-sm" variant="subtle" onClick={onClose}>
          {t("やめる")}
        </Button>
      </div>
    </section>
  );
}
