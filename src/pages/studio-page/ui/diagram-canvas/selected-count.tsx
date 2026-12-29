import { t } from "../../../../shared/lib/i18n";
import { Text, Tooltip } from "@mantine/core";

const nothingSelected = undefined;

/** キャンバスで選んでいる数。何も選んでいなければ出さない。 */
export function SelectedCount({ count }: { readonly count: number }) {
  return count === 0 ? (
    nothingSelected
  ) : (
    <Tooltip label={t("Shift＋クリック、または Shift＋ドラッグで複数選択")}>
      <Text size="xs" c="dimmed">
        {t("{0} 個選択", count)}
      </Text>
    </Tooltip>
  );
}
