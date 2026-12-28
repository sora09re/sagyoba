import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "../../../shared/lib/diagram-id";
import { getNextOrder } from "../../../shared/lib/ordered-items";
import {
  toStateIdsWithDescendants,
  removeStateDiagramElements,
  updateStateModel,
} from "./state-diagram-editing";
import { toCompositeBounds, toStateBoundsMap } from "./state-diagram-geometry";
import { countNewlyUnwritableTransitions, toStateAncestorIds } from "./state-diagram-scope";
import type {
  StateDiagram,
  StateDiagramDirection,
  StateDiagramModel,
  StateDiagramState,
} from "./types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";

const newCompositeLabel = t("複合状態");

/** 所属を変えた結果。書けなくなる遷移がある・移せない先のときは、変えずに理由を返す。 */
export type StateMembershipChange =
  | { readonly ok: true; readonly model: StateDiagramModel }
  | {
      readonly ok: false;
      readonly brokenTransitionCount: number;
      readonly reason: "invalidTarget" | "unwritableTransitions";
    };

/**
 * 状態の所属（parentStateId）をまとめて変える。複合状態を移すと、中の状態も一緒に移る。
 * - 移す先は存在する複合状態かルート（undefined）で、移す状態自身やその中の状態は選べない。
 * - Mermaid に書けなくなる遷移ができるときは変えない。
 */
export function changeStateParents(
  model: StateDiagramModel,
  nextParentByStateId: ReadonlyMap<string, string | undefined>,
): StateMembershipChange {
  for (const [stateId, parentStateId] of nextParentByStateId) {
    if (!isValidParent(model, stateId, parentStateId)) {
      return { brokenTransitionCount: 0, ok: false, reason: "invalidTarget" };
    }
  }
  const next: StateDiagramModel = {
    ...model,
    states: model.states.map((state) =>
      nextParentByStateId.has(state.id)
        ? withParent(state, nextParentByStateId.get(state.id))
        : state,
    ),
  };
  const brokenTransitionCount = countNewlyUnwritableTransitions(model, next);
  return brokenTransitionCount > 0
    ? { brokenTransitionCount, ok: false, reason: "unwritableTransitions" }
    : { model: next, ok: true };
}

/** 選んだ状態を、位置を変えずに複合状態（undefined はルート）へ移したときの結果。 */
export function planMoveStatesToComposite(
  model: StateDiagramModel,
  stateIds: readonly string[],
  parentStateId: string | undefined,
): StateMembershipChange {
  return changeStateParents(
    model,
    new Map(toTopLevelStateIds(model, stateIds).map((id) => [id, parentStateId])),
  );
}

export function moveStatesToComposite(
  diagram: StateDiagram,
  input: { readonly parentStateId: string | undefined; readonly stateIds: readonly string[] },
): StateDiagram {
  const change = planMoveStatesToComposite(diagram.stateModel, input.stateIds, input.parentStateId);
  return change.ok ? withModel(diagram, change.model) : diagram;
}

/** 選んだ状態を、位置を変えずに1つ上の階層へ出したときの結果。 */
export function planRemoveStatesFromComposite(
  model: StateDiagramModel,
  stateIds: readonly string[],
): StateMembershipChange {
  const parentOf = (id: string | undefined) =>
    model.states.find((state) => state.id === id)?.parentStateId;
  return changeStateParents(
    model,
    new Map(
      toTopLevelStateIds(model, stateIds)
        .filter((id) => parentOf(id) !== undefined)
        .map((id) => [id, parentOf(parentOf(id))]),
    ),
  );
}

export function removeStatesFromComposite(
  diagram: StateDiagram,
  input: { readonly stateIds: readonly string[] },
): StateDiagram {
  const change = planRemoveStatesFromComposite(diagram.stateModel, input.stateIds);
  return change.ok ? withModel(diagram, change.model) : diagram;
}

/**
 * 選んだ状態を中に入れた、新しい複合状態を作る。
 * 新しい複合状態は、選んだ状態の親に共通する最も内側の複合状態の中に作る。
 * すべて同じ複合状態の中なら、その子になる。書けなくなる遷移ができるときは作らない。
 */
export function planGroupStatesIntoComposite(
  model: StateDiagramModel,
  stateIds: readonly string[],
): StateMembershipChange & { readonly compositeId?: string } {
  const topLevelIds = toTopLevelStateIds(model, stateIds);
  if (topLevelIds.length === 0) {
    return { brokenTransitionCount: 0, ok: false, reason: "invalidTarget" };
  }
  const compositeId = createAvailableId(
    "state",
    model.states.map((state) => state.id),
  );
  const parentStateId = findCommonParentStateId(model, topLevelIds);
  const composite: StateDiagramState = {
    id: compositeId,
    kind: "composite",
    label: newCompositeLabel,
    order: getNextOrder(model.states),
    position: toGroupPosition(model, topLevelIds),
    ...(parentStateId === undefined ? {} : { parentStateId }),
  };
  const withComposite = { ...model, states: [...model.states, composite] };
  const change = changeStateParents(
    withComposite,
    new Map(topLevelIds.map((id) => [id, compositeId])),
  );
  return change.ok ? { ...change, compositeId } : change;
}

export function groupStatesIntoComposite(
  diagram: StateDiagram,
  input: { readonly stateIds: readonly string[] },
): StateDiagram {
  const change = planGroupStatesIntoComposite(diagram.stateModel, input.stateIds);
  return change.ok ? withModel(diagram, change.model) : diagram;
}

/** 複合状態の枠だけを消し、中の状態を1つ上の階層へ戻す。複合状態につながる遷移は消える。 */
export function ungroupCompositeState(
  diagram: StateDiagram,
  input: { readonly stateId: string },
): StateDiagram {
  const model = diagram.stateModel;
  const composite = model.states.find((state) => state.id === input.stateId);
  if (composite?.kind !== "composite") return diagram;
  const lifted = updateStateModel(diagram, (current) => ({
    ...current,
    states: current.states.map((state) =>
      state.parentStateId === composite.id ? withParent(state, composite.parentStateId) : state,
    ),
  }));
  return removeStateDiagramElements(lifted, { stateIds: [composite.id], transitionIds: [] });
}

export function changeCompositeDirection(
  diagram: StateDiagram,
  input: { readonly direction: StateDiagramDirection | undefined; readonly stateId: string },
): StateDiagram {
  return updateStateModel(diagram, (model) => ({
    ...model,
    states: model.states.map((state) => {
      if (state.id !== input.stateId || state.kind !== "composite") return state;
      const { direction: _direction, ...rest } = state;
      return input.direction === undefined || input.direction === "TB"
        ? rest
        : { ...rest, direction: input.direction };
    }),
  }));
}

/** 選んだ状態のうち、ほかに選んだ複合状態の中にあるものを除く（親と一緒に動くため）。 */
export function toTopLevelStateIds(
  model: StateDiagramModel,
  stateIds: readonly string[],
): string[] {
  const selected = new Set(stateIds);
  return [...selected].filter(
    (id) =>
      model.states.some((state) => state.id === id) &&
      !toStateAncestorIds(model, id).some((ancestorId) => selected.has(ancestorId)),
  );
}

function findCommonParentStateId(
  model: StateDiagramModel,
  stateIds: readonly string[],
): string | undefined {
  const [first, ...others] = stateIds.map((id) => {
    const parentId = model.states.find((state) => state.id === id)?.parentStateId;
    return parentId === undefined ? [] : [parentId, ...toStateAncestorIds(model, parentId)];
  });
  return first?.find((candidate) => others.every((chain) => chain.includes(candidate)));
}

function toGroupPosition(
  model: StateDiagramModel,
  stateIds: readonly string[],
): TextDiagramPosition {
  const boundsById = toStateBoundsMap(model);
  const contents = stateIds.flatMap((id) => boundsById.get(id) ?? []);
  const bounds = toCompositeBounds(contents);
  return { x: bounds.x, y: bounds.y };
}

function isValidParent(
  model: StateDiagramModel,
  stateId: string,
  parentStateId: string | undefined,
): boolean {
  if (!model.states.some((state) => state.id === stateId)) return false;
  if (parentStateId === undefined) return true;
  const parent = model.states.find((state) => state.id === parentStateId);
  return (
    parent?.kind === "composite" && !toStateIdsWithDescendants(model, [stateId]).has(parentStateId)
  );
}

function withParent(
  state: StateDiagramState,
  parentStateId: string | undefined,
): StateDiagramState {
  const { parentStateId: _parentStateId, ...rest } = state;
  return parentStateId === undefined ? rest : { ...rest, parentStateId };
}

function withModel(diagram: StateDiagram, model: StateDiagramModel): StateDiagram {
  return { ...diagram, stateModel: model };
}
