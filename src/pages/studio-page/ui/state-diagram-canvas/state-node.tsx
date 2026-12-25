import { t } from "../../../../shared/lib/i18n";
import type { NodeProps } from "@xyflow/react";
import { InlineLabelEditor } from "../common/inline-label-editor";
import { StateHandles } from "./state-handles";
import type { StateCanvasNode } from "./state-canvas-types";

/** 状態のノード。ダブルクリックで名前を編集する（開始・終了・分岐・フォーク・結合には名前がない）。 */
export function StateNode({ data, dragging, id, selected }: NodeProps<StateCanvasNode>) {
  const isNamed = data.kind === "state";
  return (
    <div
      className={toStateNodeClassName(data, dragging, selected)}
      data-state-id={id}
      onDoubleClick={(event) => {
        if (!isNamed) return;
        event.stopPropagation();
        data.onBeginEdit(id);
      }}
    >
      <StateHandles className="state-node-handle" />
      {isNamed && data.isEditing ? (
        <InlineLabelEditor
          ariaLabel={t("状態名")}
          className="state-node-input"
          label={data.label}
          onCommit={(label) => {
            data.onCommitLabel(id, label);
          }}
        />
      ) : (
        <StateNodeBody kind={data.kind} label={data.label} />
      )}
    </div>
  );
}

function StateNodeBody({
  kind,
  label,
}: {
  readonly kind: StateCanvasNode["data"]["kind"];
  readonly label: string;
}) {
  if (kind === "state") return <span className="state-node-label">{label}</span>;
  return <span aria-hidden="true" className={`state-node-glyph state-node-glyph-${kind}`} />;
}

function toStateNodeClassName(
  data: StateCanvasNode["data"],
  dragging: boolean | undefined,
  selected: boolean | undefined,
): string {
  return [
    "state-node",
    `state-node-${data.kind}`,
    dragging === true ? "state-node-dragging" : "",
    selected === true ? "state-node-selected" : "",
    data.isUnconnectable ? "state-node-unconnectable" : "",
  ]
    .filter((className) => className !== "")
    .join(" ");
}
