import { createAvailableId } from "../../../shared/lib/diagram-id";
import { getNextOrder } from "../../../shared/lib/ordered-items";
import { toStateIdsWithDescendants } from "./state-diagram-editing";
import { toStatePosition } from "./state-diagram-geometry";
import { canConnectStates } from "./state-diagram-scope";
import type {
  StateDiagram,
  StateDiagramModel,
  StateDiagramState,
  StateDiagramTransition,
} from "./types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";

export type StateDiagramFragment = {
  readonly diagramId: string;
  readonly states: readonly StateDiagramState[];
  readonly transitions: readonly StateDiagramTransition[];
};

/** 選んだ状態（複合状態は中身ごと）と、そのあいだの遷移を写し取る。 */
export function copyStateDiagramStates(
  diagram: StateDiagram,
  stateIds: readonly string[],
): StateDiagramFragment {
  const model = diagram.stateModel;
  const ids = toStateIdsWithDescendants(model, stateIds);
  return {
    diagramId: diagram.id,
    states: structuredClone(model.states.filter((state) => ids.has(state.id))),
    transitions: structuredClone(
      model.transitions.filter(
        (transition) => ids.has(transition.fromStateId) && ids.has(transition.toStateId),
      ),
    ),
  };
}

/**
 * 写し取った状態を、新しい ID で少しずらして貼り付ける。
 * いちばん外側の状態は、同じ図で元の複合状態が残っていればその中へ、なければルートへ貼る。
 */
export function pasteStateDiagramStates(
  diagram: StateDiagram,
  fragment: StateDiagramFragment,
  offset: TextDiagramPosition,
): StateDiagram {
  if (fragment.states.length === 0) return diagram;
  const model = diagram.stateModel;
  const idMap = toPastedIds(model, fragment);
  const stateOrder = getNextOrder(model.states);
  const states = fragment.states.map((state, index) =>
    toPastedState({ diagram, fragment, idMap, index, offset, order: stateOrder, state }),
  );
  const withStates: StateDiagramModel = { ...model, states: [...model.states, ...states] };
  const transitionIds = model.transitions.map((transition) => transition.id);
  const transitionOrder = getNextOrder(model.transitions);
  const transitions = fragment.transitions.flatMap((transition, index) => {
    const fromStateId = idMap.get(transition.fromStateId);
    const toStateId = idMap.get(transition.toStateId);
    if (fromStateId === undefined || toStateId === undefined) return [];
    if (!canConnectStates(withStates, fromStateId, toStateId)) return [];
    const id = createAvailableId("transition", transitionIds);
    transitionIds.push(id);
    return [{ ...transition, fromStateId, id, order: transitionOrder + index, toStateId }];
  });
  return {
    ...diagram,
    stateModel: { ...withStates, transitions: [...model.transitions, ...transitions] },
  };
}

function toPastedIds(
  model: StateDiagramModel,
  fragment: StateDiagramFragment,
): ReadonlyMap<string, string> {
  const usedIds = model.states.map((state) => state.id);
  return new Map(
    fragment.states.map((state) => {
      const id = createAvailableId("state", usedIds);
      usedIds.push(id);
      return [state.id, id];
    }),
  );
}

function toPastedState({
  diagram,
  fragment,
  idMap,
  index,
  offset,
  order,
  state,
}: {
  readonly diagram: StateDiagram;
  readonly fragment: StateDiagramFragment;
  readonly idMap: ReadonlyMap<string, string>;
  readonly index: number;
  readonly offset: TextDiagramPosition;
  readonly order: number;
  readonly state: StateDiagramState;
}): StateDiagramState {
  const { parentStateId: _parentStateId, ...rest } = state;
  const position = toStatePosition(state);
  const parentStateId = toPastedParentId(diagram, fragment, idMap, state.parentStateId);
  return {
    ...rest,
    id: idMap.get(state.id) ?? state.id,
    order: order + index,
    position: { x: position.x + offset.x, y: position.y + offset.y },
    ...(parentStateId === undefined ? {} : { parentStateId }),
  };
}

function toPastedParentId(
  diagram: StateDiagram,
  fragment: StateDiagramFragment,
  idMap: ReadonlyMap<string, string>,
  parentStateId: string | undefined,
): string | undefined {
  if (parentStateId === undefined) return undefined;
  const copiedParent = idMap.get(parentStateId);
  if (copiedParent !== undefined) return copiedParent;
  const parent = diagram.stateModel.states.find((state) => state.id === parentStateId);
  return fragment.diagramId === diagram.id && parent?.kind === "composite" ? parent.id : undefined;
}
