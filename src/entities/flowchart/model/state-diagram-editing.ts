import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "./diagram-element-id";
import { byOrder, getNextOrder } from "./ordered-items";
import { toStatePosition } from "./state-diagram-geometry";
import { canConnectStates, countNewlyUnwritableTransitions } from "./state-diagram-scope";
import type {
  StateDiagramModel,
  StateDiagramState,
  StateDiagramTransition,
  TextDiagram,
  TextDiagramPosition,
} from "./types";

const emptyStateModel: StateDiagramModel = { states: [], transitions: [] };

export function toStateModel(diagram: TextDiagram): StateDiagramModel {
  return diagram.stateModel ?? emptyStateModel;
}

/**
 * 状態を追加する。parentStateId に複合状態を渡すと、その中に追加する。
 * 位置を渡さないときは、並び順から決めた位置に置く。
 */
export function addStateDiagramState(
  diagram: TextDiagram,
  input: {
    readonly kind?: StateDiagramState["kind"];
    readonly parentStateId?: string;
    readonly position?: TextDiagramPosition;
  } = {},
): TextDiagram {
  const model = toStateModel(diagram);
  const order = getNextOrder(model.states);
  const parent = model.states.find((state) => state.id === input.parentStateId);
  const kind = input.kind ?? "state";

  return updateStateModel(diagram, (current) => ({
    ...current,
    states: [
      ...current.states,
      {
        id: createAvailableId(
          "state",
          current.states.map((state) => state.id),
        ),
        kind,
        label: toDefaultLabel(kind, order),
        order,
        position: input.position ?? toStatePosition({ order }),
        ...(parent?.kind === "composite" ? { parentStateId: parent.id } : {}),
      },
    ],
  }));
}

/**
 * 状態の名前・種別・位置を変える。種別を変えると Mermaid に書けない遷移ができる場合や、
 * 中に状態がある複合状態をほかの種別にする場合は、図をそのまま返す。
 */
export function updateStateDiagramState(
  diagram: TextDiagram,
  input: { readonly stateId: string } & Partial<
    Pick<StateDiagramState, "kind" | "label" | "position">
  >,
): TextDiagram {
  const { stateId, ...updates } = input;
  const model = toStateModel(diagram);
  const target = model.states.find((item) => item.id === stateId);
  if (target === undefined || hasSameValues(target, updates)) return diagram;
  if (updates.kind !== undefined && !canChangeStateKind(model, stateId, updates.kind)) {
    return diagram;
  }

  return updateStateModel(diagram, (current) => ({
    ...current,
    states: current.states.map((state) =>
      state.id === stateId ? toUpdatedState(state, updates) : state,
    ),
  }));
}

/** 状態の種別をこの種別に変えてよいか。 */
export function canChangeStateKind(
  model: StateDiagramModel,
  stateId: string,
  kind: StateDiagramState["kind"],
): boolean {
  const state = model.states.find((item) => item.id === stateId);
  if (state === undefined) return false;
  if (state.kind === kind) return true;
  const hasChildren = model.states.some((item) => item.parentStateId === stateId);
  if (hasChildren && kind !== "composite") return false;
  const next = {
    ...model,
    states: model.states.map((item) => (item.id === stateId ? { ...item, kind } : item)),
  };
  return countNewlyUnwritableTransitions(model, next) === 0;
}

/**
 * 遷移を追加する。始点を渡さないときは最初の状態、終点を渡さないときは始点からつなげる最初の状態を使う。
 * Mermaid に書けない組み合わせ（別々の複合状態の中どうしなど）は追加せず、図をそのまま返す。
 */
export function addStateDiagramTransition(
  diagram: TextDiagram,
  input: Partial<Pick<StateDiagramTransition, "fromStateId" | "toStateId">> = {},
): TextDiagram {
  const model = toStateModel(diagram);
  const states = model.states.toSorted(byOrder);
  const from =
    states.find((state) => state.id === input.fromStateId) ??
    states.find((state) => state.kind !== "end");
  const to =
    input.toStateId === undefined
      ? findDefaultTarget(model, states, from?.id)
      : states.find((state) => state.id === input.toStateId);

  if (from === undefined || to === undefined || !canConnectStates(model, from.id, to.id)) {
    return diagram;
  }

  return updateStateModel(diagram, (current) => ({
    ...current,
    transitions: [
      ...current.transitions,
      {
        fromStateId: from.id,
        id: createAvailableId(
          "transition",
          current.transitions.map((item) => item.id),
        ),
        label: "event",
        order: getNextOrder(current.transitions),
        toStateId: to.id,
      },
    ],
  }));
}

export function removeStateDiagramState(diagram: TextDiagram, input: { readonly stateId: string }) {
  return removeStateDiagramElements(diagram, { stateIds: [input.stateId], transitionIds: [] });
}

/**
 * 選んだ状態と遷移をまとめて削除する。複合状態は中の状態ごと消し、消えた状態につながる遷移も消す。
 */
export function removeStateDiagramElements(
  diagram: TextDiagram,
  input: { readonly stateIds: readonly string[]; readonly transitionIds: readonly string[] },
): TextDiagram {
  const model = toStateModel(diagram);
  const removed = toStateIdsWithDescendants(model, input.stateIds);
  const removedTransitions = new Set(input.transitionIds);
  const states = model.states.filter((state) => !removed.has(state.id));
  const transitions = model.transitions.filter(
    (transition) =>
      !removedTransitions.has(transition.id) &&
      !removed.has(transition.fromStateId) &&
      !removed.has(transition.toStateId),
  );

  if (states.length === model.states.length && transitions.length === model.transitions.length) {
    return diagram;
  }

  return updateStateModel(diagram, (current) => ({ ...current, states, transitions }));
}

/**
 * 遷移のラベル・ガード・アクション・両端を変える。
 * 両端を変えると Mermaid に書けなくなる場合は、図をそのまま返す。
 */
export function updateStateDiagramTransition(
  diagram: TextDiagram,
  input: { readonly transitionId: string } & Partial<
    Pick<StateDiagramTransition, "action" | "fromStateId" | "guard" | "label" | "toStateId">
  >,
): TextDiagram {
  const { transitionId, ...updates } = input;
  const model = toStateModel(diagram);
  const transition = model.transitions.find((item) => item.id === transitionId);
  if (transition === undefined || hasSameValues(transition, updates)) return diagram;
  const next = { ...transition, ...updates };
  if (!canConnectStates(model, next.fromStateId, next.toStateId)) return diagram;

  return updateStateModel(diagram, (current) => ({
    ...current,
    transitions: current.transitions.map((item) => (item.id === transitionId ? next : item)),
  }));
}

/** 状態と、その中にある状態（入れ子を含む）の ID。 */
export function toStateIdsWithDescendants(
  model: StateDiagramModel,
  stateIds: readonly string[],
): Set<string> {
  const ids = new Set(stateIds.filter((id) => model.states.some((state) => state.id === id)));
  let size = 0;
  while (size !== ids.size) {
    size = ids.size;
    for (const state of model.states) {
      if (state.parentStateId !== undefined && ids.has(state.parentStateId)) ids.add(state.id);
    }
  }
  return ids;
}

export function updateStateModel(
  diagram: TextDiagram,
  update: (model: StateDiagramModel) => StateDiagramModel,
): TextDiagram {
  return { ...diagram, stateModel: update(toStateModel(diagram)) };
}

function hasSameValues(item: object, updates: object): boolean {
  const current = new Map(Object.entries(item));
  return Object.entries(updates).every(
    ([key, value]) => JSON.stringify(value) === JSON.stringify(current.get(key)),
  );
}

function toUpdatedState(
  state: StateDiagramState,
  updates: Partial<Pick<StateDiagramState, "kind" | "label" | "position">>,
): StateDiagramState {
  const next = { ...state, ...updates };
  if (next.kind === "composite" || next.direction === undefined) return next;
  const { direction: _direction, ...withoutDirection } = next;
  return withoutDirection;
}

function findDefaultTarget(
  model: StateDiagramModel,
  states: readonly StateDiagramState[],
  fromStateId: string | undefined,
): StateDiagramState | undefined {
  if (fromStateId === undefined) return undefined;
  return (
    states.find(
      (state) => state.id !== fromStateId && canConnectStates(model, fromStateId, state.id),
    ) ??
    states.find(
      (state) => state.id === fromStateId && canConnectStates(model, fromStateId, state.id),
    )
  );
}

function toDefaultLabel(kind: StateDiagramState["kind"], order: number): string {
  if (kind === "start") return t("開始");
  if (kind === "end") return t("終了");
  if (kind === "composite") return t("複合状態");
  return `State ${order}`;
}
