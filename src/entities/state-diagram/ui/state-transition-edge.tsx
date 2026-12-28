import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";
import type { StateTransitionEdge as StateTransitionEdgeType } from "./state-canvas-types";

/**
 * 遷移の線。道筋は図の位置から決めたもの（data.path）を描く。
 * ラベル（イベント [ガード] / アクション）をクリックしても選べる。
 */
const emptyData = { labelX: 0, labelY: 0, onSelect: () => {}, path: "", text: "" };

export function StateTransitionEdge({
  data = emptyData,
  id,
  markerEnd,
  selected,
  style,
}: EdgeProps<StateTransitionEdgeType>) {
  const { labelX, labelY, path, text } = data;

  return (
    <>
      <BaseEdge id={id} interactionWidth={18} markerEnd={markerEnd} path={path} style={style} />
      {text === "" ? undefined : (
        <EdgeLabelRenderer>
          <button
            className={`state-transition-label nodrag nopan${selected === true ? " is-selected" : ""}`}
            data-edge-label={id}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              data.onSelect(id);
            }}
          >
            {text}
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
