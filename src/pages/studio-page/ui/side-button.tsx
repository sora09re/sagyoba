import { ActionIcon, Tooltip } from "@mantine/core";
import { Columns2 } from "lucide-react";
import { t } from "@/shared/lib/i18n";

type SideButtonProps = {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly title: string;
};

/** 図やノートを、今開いているものの右に並べて開くボタン。 */
export function SideButton({ isOpen, onToggle, title }: SideButtonProps) {
  return (
    <Tooltip label={isOpen ? t("右に並べるのをやめる") : t("右に並べて開く")}>
      <ActionIcon
        aria-label={t("{0}を右に並べて開く", title)}
        aria-pressed={isOpen}
        className="diagram-list-side"
        color={isOpen ? "teal" : "gray"}
        size={24}
        variant="subtle"
        onClick={onToggle}
      >
        <Columns2 size={16} />
      </ActionIcon>
    </Tooltip>
  );
}
