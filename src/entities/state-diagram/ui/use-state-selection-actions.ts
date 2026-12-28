import { t } from "../../../shared/lib/i18n";
import { byOrder } from "../../../shared/lib/ordered-items";
import {
  groupStatesIntoComposite,
  moveStatesToComposite,
  planGroupStatesIntoComposite,
  planMoveStatesToComposite,
  planRemoveStatesFromComposite,
  removeStatesFromComposite,
  type StateMembershipChange,
} from "../model/state-diagram-composite";
import { removeStateDiagramElements } from "../model/state-diagram-editing";
import { toStateAncestorIds } from "../model/state-diagram-scope";
import type { StateDiagramModel } from "../model/types";
import type { StateCanvasEditor, StateCanvasSelection } from "./state-canvas-types";

type CompositeMoveItem = {
  readonly depth: number;
  /** 移せないときの理由。移せるときは undefined。 */
  readonly disabledReason: string | undefined;
  readonly id: string;
  readonly isCurrent: boolean;
  readonly label: string;
};

/** 選んだ状態を複合状態に移す・複合状態から外す操作。状態を選んでいないときは undefined。 */
export type CompositeMove = {
  readonly canRemoveFromComposite: boolean;
  readonly items: readonly CompositeMoveItem[];
  readonly moveToComposite: (compositeId: string) => void;
  readonly removeFromComposite: () => void;
};

type UseStateSelectionActionsInput = {
  readonly model: StateDiagramModel;
  readonly onClearSelection: () => void;
  readonly onEdit: StateCanvasEditor;
  readonly onSelect: (selection: StateCanvasSelection) => void;
  readonly selectStates: (stateIds: readonly string[], selection: StateCanvasSelection) => void;
  readonly selectedStateIds: readonly string[];
  readonly selection: StateCanvasSelection;
  readonly setEditingStateId: (stateId: string | undefined) => void;
  readonly showNotice: (message: string) => void;
};

/** 選んでいる状態（複数可）と、主に選んでいる複合状態・遷移に対する操作。 */
export function useStateSelectionActions(input: UseStateSelectionActionsInput) {
  const { model, onEdit, showNotice } = input;
  const stateIds = toSelectedStateIds(input.selectedStateIds, input.selection);
  const groupSelection = async () => {
    if (stateIds.length === 0) return;
    const plan = planGroupStatesIntoComposite(model, stateIds);
    if (!plan.ok) {
      showNotice(toRefusalMessage(t("複合状態にできません"), plan));
      return;
    }
    const next = await onEdit((current) => groupStatesIntoComposite(current, { stateIds }));
    const created = next?.stateModel.states.find(
      (state) => !model.states.some((item) => item.id === state.id),
    );
    if (created === undefined) return;
    // 作った直後は名前を入力する状態にする。
    input.onSelect({ id: created.id, type: "state" });
    input.selectStates([], { id: created.id, type: "state" });
    input.setEditingStateId(created.id);
  };

  return {
    compositeMove: toCompositeMove(input, stateIds),
    deleteSelection: () => {
      const transitionIds = input.selection?.type === "transition" ? [input.selection.id] : [];
      if (stateIds.length === 0 && transitionIds.length === 0) return;
      input.onClearSelection();
      void onEdit((current) => removeStateDiagramElements(current, { stateIds, transitionIds }));
    },
    groupSelection,
    selectedStateIds: stateIds,
  };
}

/** キャンバスで選んだ状態と、主に選んでいる状態（複合状態をラベルで選んだときなど）を合わせる。 */
function toSelectedStateIds(
  selectedStateIds: readonly string[],
  selection: StateCanvasSelection,
): string[] {
  const ids = new Set(selectedStateIds);
  if (selection?.type === "state") ids.add(selection.id);
  return [...ids];
}

function toCompositeMove(
  { model, onEdit, showNotice }: UseStateSelectionActionsInput,
  stateIds: readonly string[],
): CompositeMove | undefined {
  if (stateIds.length === 0) return undefined;
  const selected = model.states.filter((state) => stateIds.includes(state.id));
  return {
    canRemoveFromComposite: selected.some((state) => state.parentStateId !== undefined),
    items: model.states
      .filter((state) => state.kind === "composite")
      .toSorted(byOrder)
      .map((composite) => {
        const plan = planMoveStatesToComposite(model, stateIds, composite.id);
        return {
          depth: toStateAncestorIds(model, composite.id).length,
          disabledReason: plan.ok ? undefined : toMoveReason(plan),
          id: composite.id,
          isCurrent: selected.every((state) => state.parentStateId === composite.id),
          label: composite.label,
        };
      })
      .toSorted((left, right) =>
        toTreeKey(model, left.id).localeCompare(toTreeKey(model, right.id)),
      ),
    moveToComposite: (compositeId) => {
      void onEdit((current) =>
        moveStatesToComposite(current, { parentStateId: compositeId, stateIds }),
      );
    },
    removeFromComposite: () => {
      const plan = planRemoveStatesFromComposite(model, stateIds);
      if (!plan.ok) {
        showNotice(toRefusalMessage(t("複合状態から外せません"), plan));
        return;
      }
      void onEdit((current) => removeStatesFromComposite(current, { stateIds }));
    },
  };
}

/** 入れ子が分かるよう、親から順に並べるための並び替えの鍵。 */
function toTreeKey(model: StateDiagramModel, stateId: string): string {
  return [stateId, ...toStateAncestorIds(model, stateId)]
    .toReversed()
    .map((id) => String(model.states.find((state) => state.id === id)?.order ?? 0).padStart(6, "0"))
    .join("/");
}

function toMoveReason(plan: Exclude<StateMembershipChange, { readonly ok: true }>): string {
  return plan.reason === "invalidTarget"
    ? t("選んだ複合状態の中へは移せません")
    : t("遷移が{0}件、Mermaid で書けなくなります", plan.brokenTransitionCount);
}

function toRefusalMessage(
  prefix: string,
  plan: Exclude<StateMembershipChange, { readonly ok: true }>,
): string {
  return `${prefix}：${toMoveReason(plan)}`;
}
