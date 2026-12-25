import { t } from "../../../../shared/lib/i18n";
import type { NodeProps } from "@xyflow/react";
import { InlineLabelEditor } from "../common/inline-label-editor";
import { StateHandles } from "./state-handles";
import type { StateCompositeNode } from "./state-canvas-types";

/**
 * 複合状態の枠。枠そのものはクリックを受け取らず、左上のラベルだけで選ぶ。
 * ラベルのクリックで選択、ダブルクリックで名前を編集する。選んでいるときは辺から遷移を引ける。
 */
export function StateCompositeFrame({ data, id }: NodeProps<StateCompositeNode>) {
  return (
    <div className={toCompositeClassName(data)} data-state-id={id}>
      <StateHandles className="state-composite-handle" />
      {data.isEditing ? (
        <InlineLabelEditor
          ariaLabel={t("状態名")}
          className="state-composite-label state-composite-label-input"
          label={data.label}
          onCommit={(label) => {
            data.onCommitLabel(id, label);
          }}
        />
      ) : (
        <button
          aria-label={t("複合状態「{0}」", data.label)}
          aria-pressed={data.isSelected}
          className="state-composite-label nodrag nopan"
          title={t("クリックで選択、ダブルクリックで名前を編集")}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            data.onSelect(id);
          }}
          onDoubleClick={(event) => {
            event.stopPropagation();
            data.onBeginEdit(id);
          }}
        >
          {data.label}
        </button>
      )}
    </div>
  );
}

function toCompositeClassName(data: StateCompositeNode["data"]): string {
  return [
    "state-composite",
    data.isSelected ? "state-composite-selected" : "",
    data.isDropTarget ? "state-composite-drop-target" : "",
    data.isUnconnectable ? "state-composite-unconnectable" : "",
  ]
    .filter((className) => className !== "")
    .join(" ");
}
