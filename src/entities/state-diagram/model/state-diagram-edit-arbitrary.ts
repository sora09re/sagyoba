/** テストで使う、状態遷移図をランダムに編集する操作。 */
import {
  array as arrayOf,
  constant,
  constantFrom,
  integer,
  nat,
  oneof,
  option,
  record,
  type Arbitrary,
} from "fast-check";
import {
  addStateDiagramState,
  addStateDiagramTransition,
  removeStateDiagramElements,
  updateStateDiagramState,
  updateStateDiagramTransition,
} from "./state-diagram-editing";
import {
  changeCompositeDirection,
  groupStatesIntoComposite,
  moveStatesToComposite,
  removeStatesFromComposite,
  ungroupCompositeState,
} from "./state-diagram-composite";
import { commitStatePositions } from "./state-diagram-positions";
import { copyStateDiagramStates, pasteStateDiagramStates } from "./state-diagram-clipboard";
import { layoutStateDiagram } from "./state-diagram-layout";
import type { StateDiagramElementKind } from "./state-diagram-integrity";
import type { StateDiagram, StateDiagramState } from "./state-diagram-types";

export type StateEditAction = {
  readonly apply: (diagram: StateDiagram) => StateDiagram;
  readonly creates: readonly StateDiagramElementKind[];
  readonly input: unknown;
  readonly kind: string;
};

const index = nat({ max: 20 });
const indexes = arrayOf(index, { minLength: 1, maxLength: 3 });
const kindList = ["state", "composite", "start", "end", "choice", "fork", "join"] as const;
const kinds = constantFrom<StateDiagramState["kind"]>(...kindList);

function at<T>(items: readonly T[], position: number): T | undefined {
  return items.length === 0 ? undefined : items[position % items.length];
}

const states = (diagram: StateDiagram) => diagram.stateModel.states;
const stateIdAt = (diagram: StateDiagram, position: number) =>
  at(states(diagram), position)?.id ?? "";

function stateIdsAt(diagram: StateDiagram, positions: readonly number[]): string[] {
  return [...new Set(positions.map((position) => stateIdAt(diagram, position)))];
}

function compositeIdAt(diagram: StateDiagram, position: number | null): string | undefined {
  const composites = states(diagram).filter((state) => state.kind === "composite");
  return position === null ? undefined : at(composites, position)?.id;
}

const transitionIdAt = (diagram: StateDiagram, position: number) =>
  at(diagram.stateModel.transitions, position)?.id ?? "";

function edit<Input>(
  kind: string,
  creates: readonly StateDiagramElementKind[],
  input: Arbitrary<Input>,
  apply: (diagram: StateDiagram, value: Input) => StateDiagram,
): Arbitrary<StateEditAction> {
  return input.map((value) => ({
    apply: (diagram) => apply(diagram, value),
    creates,
    input: value,
    kind,
  }));
}

const point = record({ x: integer({ min: -200, max: 800 }), y: integer({ min: -200, max: 800 }) });

/** 状態遷移図を編集する純粋関数の呼び出しを、ランダムに作る。対象は図の中で「何番目か」で選ぶ。 */
export const stateEditArbitrary: Arbitrary<StateEditAction> = oneof(
  edit("addState", ["states"], record({ kind: kinds, parent: option(index) }), (diagram, value) =>
    addStateDiagramState(diagram, {
      kind: value.kind,
      parentStateId: compositeIdAt(diagram, value.parent),
    }),
  ),
  edit("addTransition", ["transitions"], record({ from: index, to: index }), (diagram, value) =>
    addStateDiagramTransition(diagram, {
      fromStateId: stateIdAt(diagram, value.from),
      toStateId: stateIdAt(diagram, value.to),
    }),
  ),
  edit(
    "removeElements",
    [],
    record({ states: arrayOf(index, { maxLength: 3 }), transition: option(index) }),
    (diagram, value) =>
      removeStateDiagramElements(diagram, {
        stateIds: stateIdsAt(diagram, value.states),
        transitionIds: value.transition === null ? [] : [transitionIdAt(diagram, value.transition)],
      }),
  ),
  edit("group", ["states"], indexes, (diagram, value) =>
    groupStatesIntoComposite(diagram, { stateIds: stateIdsAt(diagram, value) }),
  ),
  edit("ungroup", [], index, (diagram, value) =>
    ungroupCompositeState(diagram, { stateId: compositeIdAt(diagram, value) ?? "" }),
  ),
  edit("moveToComposite", [], record({ parent: option(index), states: indexes }), (d, value) =>
    moveStatesToComposite(d, {
      parentStateId: compositeIdAt(d, value.parent),
      stateIds: stateIdsAt(d, value.states),
    }),
  ),
  edit("removeFromComposite", [], indexes, (diagram, value) =>
    removeStatesFromComposite(diagram, { stateIds: stateIdsAt(diagram, value) }),
  ),
  edit(
    "drag",
    [],
    record({ parent: option(index), position: point, states: indexes }),
    (diagram, value) => {
      const stateIds = stateIdsAt(diagram, value.states);
      return commitStatePositions(diagram, {
        nextParentByStateId: new Map(
          stateIds.map((id) => [id, compositeIdAt(diagram, value.parent)]),
        ),
        updates: stateIds.map((stateId) => ({ stateId, x: value.position.x, y: value.position.y })),
      });
    },
  ),
  edit("copyPaste", ["states", "transitions"], indexes, (diagram, value) =>
    pasteStateDiagramStates(diagram, copyStateDiagramStates(diagram, stateIdsAt(diagram, value)), {
      x: 32,
      y: 32,
    }),
  ),
  edit("changeKind", [], record({ kind: kinds, state: index }), (diagram, value) =>
    updateStateDiagramState(diagram, {
      kind: value.kind,
      stateId: stateIdAt(diagram, value.state),
    }),
  ),
  edit(
    "changeTransitionEnds",
    [],
    record({ from: index, to: index, transition: index }),
    (diagram, value) =>
      updateStateDiagramTransition(diagram, {
        fromStateId: stateIdAt(diagram, value.from),
        toStateId: stateIdAt(diagram, value.to),
        transitionId: transitionIdAt(diagram, value.transition),
      }),
  ),
  edit(
    "direction",
    [],
    record({ direction: constantFrom("LR", "TB", "BT", "RL" as const), state: index }),
    (diagram, value) =>
      changeCompositeDirection(diagram, {
        direction: value.direction,
        stateId: compositeIdAt(diagram, value.state) ?? "",
      }),
  ),
  edit("layout", [], constant({}), (diagram) => layoutStateDiagram(diagram)),
);
