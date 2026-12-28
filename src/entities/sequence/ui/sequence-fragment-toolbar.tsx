import { t } from "../../../shared/lib/i18n";
import { BoxSelect, Pencil, SplitSquareVertical, Trash2, Ungroup, X } from "lucide-react";
import {
  resolveSequenceFragmentKind,
  sequenceFragmentKinds,
  toSequenceFragmentKind,
} from "../model/sequence-fragment-kinds";
import type { SequenceFragment } from "../model/sequence-diagram-types";
import { addBranchAndEdit, type SequenceCanvasActions } from "./sequence-canvas-actions";
import type { SequenceFragmentBox } from "./sequence-fragment-layout";
import { InlineIconButton, SelectionToolbar } from "./sequence-inline-controls";
import type { SequenceCanvasSelection } from "./sequence-message-types";

/**
 * 枠を選んだときだけ出す操作の欄。種類の変更、区切り（else など）の追加、
 * 枠を外す（中身は残す）、枠と中身の削除。
 */
export function FragmentSelectionToolbar({
  actions,
  box,
  fragment,
  onEdit,
  onStartEditing,
}: {
  readonly actions: SequenceCanvasActions;
  readonly box: SequenceFragmentBox;
  readonly fragment: SequenceFragment;
  readonly onEdit: () => void;
  readonly onStartEditing: (selection: SequenceCanvasSelection) => void;
}) {
  const { branchKeyword } = resolveSequenceFragmentKind(fragment.kind);

  return (
    <SelectionToolbar
      ariaLabel={t("枠の操作")}
      position={{ align: "start", centerX: box.x + box.width + 8, top: box.y }}
    >
      <select
        aria-label={t("枠の種類")}
        className="sequence-inline-select sequence-inline-fragment-select"
        value={fragment.kind}
        onChange={(event) => {
          const nextKind = toSequenceFragmentKind(event.currentTarget.value);

          if (nextKind !== undefined) {
            actions.onChangeFragmentKind(fragment.id, nextKind);
          }
        }}
      >
        {sequenceFragmentKinds.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.label}
          </option>
        ))}
      </select>
      <InlineIconButton
        ariaLabel={t("枠の条件を直す（ダブルクリックでも直せます）")}
        disabled={false}
        onClick={onEdit}
      >
        <Pencil size={14} />
      </InlineIconButton>
      {branchKeyword === undefined ? undefined : (
        <InlineIconButton
          ariaLabel={t("{0} の区切りを足す", branchKeyword)}
          disabled={false}
          onClick={() => void addBranchAndEdit(fragment, actions, onStartEditing)}
        >
          <SplitSquareVertical size={14} />
        </InlineIconButton>
      )}
      <InlineIconButton
        ariaLabel={t("枠を外す（中身は残す・Delete キー）")}
        disabled={false}
        onClick={() => {
          actions.onUnwrapFragment(fragment.id);
        }}
      >
        <Ungroup size={14} />
      </InlineIconButton>
      <InlineIconButton
        ariaLabel={t("枠と中身を削除")}
        disabled={false}
        onClick={() => {
          actions.onRemoveFragment(fragment.id);
        }}
      >
        <Trash2 size={14} />
      </InlineIconButton>
    </SelectionToolbar>
  );
}

/** 枠を選んでいる間、区切りの文字の右に出す「区切りを消す」ボタン。 */
export function FragmentBranchRemoveButtons({
  actions,
  box,
}: {
  readonly actions: SequenceCanvasActions;
  readonly box: SequenceFragmentBox;
}) {
  return box.branches.map((branch) => (
    <button
      aria-label={t("区切り「{0}」を消す（中身は上の区切りへ）", branch.label)}
      className="sequence-inline-control sequence-branch-remove-button"
      key={branch.branchId}
      style={{ left: box.x + box.width - 30, top: branch.y + 8 }}
      title={t("区切り「{0}」を消す（中身は上の区切りへ）", branch.label)}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        actions.onRemoveFragmentBranch(box.id, branch.branchId);
      }}
    >
      <X size={12} />
    </button>
  ));
}

/** Shift・⌘ クリックで複数を選んだときの操作の欄。 */
export function MultiSelectionToolbar({
  count,
  position,
  onWrap,
}: {
  readonly count: number;
  readonly position: {
    readonly align?: "center" | "start";
    readonly centerX: number;
    readonly top: number;
  };
  readonly onWrap: () => void;
}) {
  return (
    <SelectionToolbar ariaLabel={t("選んだものの操作")} position={position}>
      <span className="sequence-selection-count">{t("{0} 個を選択中", String(count))}</span>
      <button className="sequence-inline-text-button" type="button" onClick={onWrap}>
        <BoxSelect size={14} />
        {t("枠で囲む（⌘G）")}
      </button>
    </SelectionToolbar>
  );
}
