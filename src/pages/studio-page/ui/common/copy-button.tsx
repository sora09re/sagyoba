import { ActionIcon } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import { Check, Copy, X } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";

type CopyButtonProps = {
  readonly className?: string;
  /** 押す前の名前。押した後は、できたかどうかの文に変わる。 */
  readonly label: string;
  readonly text: string;
};

/** 文をコピーするボタン。できたかどうかを、少しのあいだ印で知らせる。 */
export function CopyButton({ className, label, text }: CopyButtonProps) {
  const { copied, copy, error } = useClipboard({ timeout: 1500 });
  const look = toLook(label, copied, error !== null);
  return (
    <ActionIcon
      aria-label={look.label}
      className={className}
      color="gray"
      size="sm"
      title={look.label}
      variant="subtle"
      onClick={() => {
        copy(text);
      }}
    >
      <look.Icon size={14} />
    </ActionIcon>
  );
}

function toLook(label: string, isCopied: boolean, isFailed: boolean) {
  if (isCopied) return { Icon: Check, label: t("コピーしました。") };
  if (isFailed) return { Icon: X, label: t("コピーできませんでした") };
  return { Icon: Copy, label };
}
