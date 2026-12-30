import { ActionIcon, Text, Tooltip, type ActionIconProps } from "@mantine/core";
import { LayoutGrid, Trash2 } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import type { useAutoLayout } from "./use-auto-layout";

export type AutoLayout = ReturnType<typeof useAutoLayout>;

type CanvasToolbarButtonProps = Omit<ActionIconProps, "size"> & {
  readonly "aria-pressed"?: boolean;
  readonly label: string;
  readonly onClick: (() => void) | undefined;
  /** 重ねると出す説明。省略すると label と同じ。 */
  readonly tooltip?: string;
};

/** キャンバスの操作バーに並べるボタン。 */
export function CanvasToolbarButton({
  label,
  tooltip = label,
  variant = "default",
  ...button
}: CanvasToolbarButtonProps) {
  return (
    <Tooltip label={tooltip}>
      <ActionIcon {...button} aria-label={label} size="xl" variant={variant} />
    </Tooltip>
  );
}

export function AutoLayoutButton({ autoLayout }: { readonly autoLayout: AutoLayout }) {
  return (
    <>
      <CanvasToolbarButton
        disabled={autoLayout.disabled}
        label={t("自動整列")}
        loading={autoLayout.busy}
        onClick={() => void autoLayout.arrange()}
      >
        <LayoutGrid size={20} />
      </CanvasToolbarButton>
      {autoLayout.error !== "" && (
        <Text component="output" c="red" size="xs">
          {autoLayout.error}
        </Text>
      )}
    </>
  );
}

export function DeleteSelectionButton({
  onDeleteSelection,
}: {
  /** 何も選んでいなければ undefined。 */
  readonly onDeleteSelection: (() => void) | undefined;
}) {
  return (
    <CanvasToolbarButton
      disabled={onDeleteSelection === undefined}
      label={t("選んだものを削除")}
      tooltip={t("選んだものを削除（Delete キー）")}
      onClick={onDeleteSelection}
    >
      <Trash2 size={20} />
    </CanvasToolbarButton>
  );
}
