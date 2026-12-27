import { Button } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import { Check, Copy, X } from "lucide-react";
import type { Table } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { toMarkdownTable } from "./markdown-table";

/** 表を Markdown の表としてコピーするボタン。できたかどうかを、少しのあいだ文で知らせる。 */
export function CopyMarkdownTable({ table }: { readonly table: Table }) {
  const { copied, copy, error } = useClipboard({ timeout: 1500 });
  const look = toLook(copied, error !== null);
  return (
    <Button
      color="gray"
      leftSection={<look.Icon size={14} />}
      size="compact-sm"
      variant="subtle"
      onClick={() => {
        copy(toMarkdownTable(table));
      }}
    >
      {look.label}
    </Button>
  );
}

function toLook(isCopied: boolean, isFailed: boolean) {
  if (isCopied) return { Icon: Check, label: t("コピーしました。") };
  if (isFailed) return { Icon: X, label: t("コピーできませんでした") };
  return { Icon: Copy, label: t("Markdown としてコピー") };
}
