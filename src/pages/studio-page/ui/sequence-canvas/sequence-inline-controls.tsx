import { t } from "../../../../shared/lib/i18n";
import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { toShrunk } from "./sequence-shrink";

export function InlineIconButton({
  ariaLabel,
  children,
  disabled,
  onClick,
}: {
  readonly ariaLabel: string;
  readonly children: ReactNode;
  readonly disabled: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      aria-label={ariaLabel}
      className="sequence-inline-icon-button"
      disabled={disabled}
      title={ariaLabel}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export type ToolbarPosition = {
  /** start のときは centerX を左端にする。 */
  readonly align?: "center" | "start";
  readonly centerX: number;
  readonly top: number;
};

/** 選んだもののそばに出す、小さな操作の欄。 */
export function SelectionToolbar({
  ariaLabel,
  children,
  position,
}: {
  readonly ariaLabel: string;
  readonly children: ReactNode;
  readonly position: ToolbarPosition;
}) {
  return (
    <div
      aria-label={ariaLabel}
      className="sequence-inline-control sequence-selection-toolbar"
      role="toolbar"
      style={{
        left: toShrunk(position.centerX),
        top: toShrunk(position.top),
        transform: position.align === "start" ? "none" : undefined,
      }}
    >
      {children}
    </div>
  );
}

export function EditAndRemoveButtons({
  canRemove = true,
  label,
  removeHint,
  onEdit,
  onRemove,
}: {
  readonly canRemove?: boolean;
  readonly label: string;
  readonly removeHint?: string;
  readonly onEdit: () => void;
  readonly onRemove: () => void;
}) {
  return (
    <>
      <InlineIconButton
        ariaLabel={t("{0}の文字を直す（ダブルクリックでも直せます）", label)}
        disabled={false}
        onClick={onEdit}
      >
        <Pencil size={14} />
      </InlineIconButton>
      <InlineIconButton
        ariaLabel={
          canRemove ? t("{0}を削除（Delete キー）", label) : (removeHint ?? t("{0}を削除", label))
        }
        disabled={!canRemove}
        onClick={onRemove}
      >
        <Trash2 size={14} />
      </InlineIconButton>
    </>
  );
}
