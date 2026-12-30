import { t } from "../../../shared/lib/i18n";
import { ActionIcon, Group, Title, Tooltip } from "@mantine/core";
import { Trash2 } from "lucide-react";

type ElementHeadingProps = {
  readonly isRemoveDisabled?: boolean;
  readonly onRemove: () => void;
  /** 見えている要素のほかにも消えるものがあるときの説明。 */
  readonly removeHint?: string;
  readonly title: string;
};

/** 選んだ要素の種類と、その要素を消すボタン。 */
export function ElementHeading({
  isRemoveDisabled = false,
  onRemove,
  removeHint,
  title,
}: ElementHeadingProps) {
  const removeLabel = t("{0}を削除", title);
  return (
    <Group justify="space-between" wrap="nowrap">
      <Title className="inspector-heading" order={2}>
        {title}
      </Title>
      <Tooltip label={removeHint ?? removeLabel}>
        <ActionIcon
          aria-label={removeLabel}
          color="red"
          disabled={isRemoveDisabled}
          size="md"
          variant="subtle"
          onClick={onRemove}
        >
          <Trash2 size={16} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
