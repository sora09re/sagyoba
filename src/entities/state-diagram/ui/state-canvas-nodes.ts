import { t } from "../../../shared/lib/i18n";
import { byOrder } from "../../../shared/lib/ordered-items";
import { toStateAncestorIds } from "../model/state-diagram-scope";
import { toStateBoundsMap, type StateBounds } from "../model/state-diagram-geometry";
import type { StateDiagramModel, StateDiagramState } from "../model/types";
import type {
  StateCanvasElement,
  StateCanvasSelection,
  StateLabelEditing,
} from "./state-canvas-types";

const kindLabel = {
  choice: t("分岐"),
  composite: t("複合状態"),
  end: t("終了"),
  fork: t("フォーク"),
  join: t("結合"),
  start: t("開始"),
  state: t("状態"),
} as const satisfies Record<StateDiagramState["kind"], string>;

/** 状態のノードは、枠（複合状態）と遷移の線より手前に描く。 */
const stateNodeZIndex = 100;

export type StateCanvasNodesInput = StateLabelEditing & {
  /** 枠の大きさを決める図。ドラッグ中は、動かしている位置を当てはめた図を渡す。 */
  readonly layoutModel: StateDiagramModel;
  readonly dropTargetStateId: string | undefined;
  readonly editingStateId: string | undefined;
  readonly isUnconnectable: (stateId: string) => boolean;
  readonly model: StateDiagramModel;
  readonly onSelectComposite: (stateId: string) => void;
  readonly selection: StateCanvasSelection;
};

/**
 * 保存される図から、キャンバスに出すノードを作る。どの状態があるかは、この図だけで決める。
 * 中身のある複合状態は枠として、中身を囲む大きさで描く。入れ子が深いほど手前に描く。
 */
export function toStateCanvasNodes(input: StateCanvasNodesInput): StateCanvasElement[] {
  const boundsById = toStateBoundsMap(input.layoutModel);
  return input.model.states.toSorted(byOrder).flatMap((state) => {
    const bounds = boundsById.get(state.id);
    if (bounds === undefined) return [];
    return [
      state.kind === "composite"
        ? toCompositeNode(input, state, bounds)
        : toStateNode(input, state, bounds),
    ];
  });
}

function toStateNode(
  input: StateCanvasNodesInput,
  state: StateDiagramState,
  bounds: StateBounds,
): StateCanvasElement {
  return {
    ariaLabel: state.kind === "state" ? t("状態 {0}", state.label) : kindLabel[state.kind],
    data: {
      isEditing: input.editingStateId === state.id,
      isUnconnectable: input.isUnconnectable(state.id),
      kind: state.kind,
      label: state.label,
      onBeginEdit: input.onBeginEdit,
      onCancelEdit: input.onCancelEdit,
      onCommitLabel: input.onCommitLabel,
    },
    height: bounds.height,
    id: state.id,
    measured: toMeasured(bounds),
    position: { x: bounds.x, y: bounds.y },
    selected: input.selection?.type === "state" && input.selection.id === state.id,
    type: "state-node",
    width: bounds.width,
    zIndex: stateNodeZIndex,
  };
}

function toCompositeNode(
  input: StateCanvasNodesInput,
  state: StateDiagramState,
  bounds: StateBounds,
): StateCanvasElement {
  return {
    data: {
      isDropTarget: input.dropTargetStateId === state.id,
      isEditing: input.editingStateId === state.id,
      isSelected: input.selection?.type === "state" && input.selection.id === state.id,
      isUnconnectable: input.isUnconnectable(state.id),
      label: state.label,
      onBeginEdit: input.onBeginEdit,
      onCancelEdit: input.onCancelEdit,
      onCommitLabel: input.onCommitLabel,
      onSelect: input.onSelectComposite,
    },
    draggable: false,
    height: bounds.height,
    id: state.id,
    measured: toMeasured(bounds),
    position: { x: bounds.x, y: bounds.y },
    selectable: false,
    type: "state-composite",
    width: bounds.width,
    zIndex: toStateAncestorIds(input.model, state.id).length,
  };
}

/**
 * 大きさは図から決まるため、React Flow が測る前から measured として渡す。ノードを作り直すたびに
 * measured がないと、React Flow はつなぐ点の位置を捨てて線を描けなくなる。
 */
function toMeasured(bounds: StateBounds) {
  return { height: bounds.height, width: bounds.width };
}
