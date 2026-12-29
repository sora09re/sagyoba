import { t } from "../../../shared/lib/i18n";
import { ActionIcon, Tooltip, UnstyledButton } from "@mantine/core";
import { ChevronLeft, ChevronRight, Menu } from "lucide-react";
import type { AiPresence } from "#shared/sync-protocol.ts";
import { toAiLabel, toAiState } from "./ai-settings/ai-presence-label";

type PanelHandleProps = {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  /** メニューを閉じているあいだも、AI の様子が分かるように印を出す。 */
  readonly presence: readonly AiPresence[] | undefined;
};

/** メニューとキャンバスの境目に置く取っ手。開くのも閉じるのも同じ所でできる。 */
export function PanelHandle({ isOpen, onToggle, presence }: PanelHandleProps) {
  const Icon = isOpen ? ChevronLeft : ChevronRight;
  const { ai, label, tooltip } = toToggleLabels(isOpen, presence);

  return (
    <Tooltip label={tooltip} position="right">
      <UnstyledButton
        aria-description={ai && toAiLabel(ai)}
        aria-expanded={isOpen}
        aria-label={label}
        className="panel-handle"
        onClick={onToggle}
      >
        {ai !== undefined && <AiMark presence={ai} />}
        <Icon aria-hidden="true" size={16} />
      </UnstyledButton>
    </Tooltip>
  );
}

/** 狭い画面で、取っ手の代わりに上の帯の左端へ出すボタン。 */
export function PanelMenuButton({ isOpen, onToggle, presence }: PanelHandleProps) {
  const { ai, label, tooltip } = toToggleLabels(isOpen, presence);

  return (
    <Tooltip label={tooltip}>
      <ActionIcon
        aria-description={ai && toAiLabel(ai)}
        aria-expanded={isOpen}
        aria-label={label}
        className="panel-menu-button"
        color="gray"
        size="md"
        variant="subtle"
        onClick={onToggle}
      >
        <Menu aria-hidden="true" size={18} />
        {ai !== undefined && <AiMark presence={ai} />}
      </ActionIcon>
    </Tooltip>
  );
}

function AiMark({ presence }: { readonly presence: readonly AiPresence[] }) {
  return (
    <span aria-hidden="true" className="panel-handle-ai" data-state={toAiState(presence)}>
      <span className="ai-status-dot" />
    </span>
  );
}

function toToggleLabels(isOpen: boolean, presence: readonly AiPresence[] | undefined) {
  const label = isOpen ? t("メニューを隠す") : t("メニューを表示");
  const ai = isOpen ? undefined : presence;
  return {
    ai,
    label,
    tooltip: ai === undefined ? label : t("{0}（{1}）", label, toAiLabel(ai)),
  };
}
