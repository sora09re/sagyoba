import { changeStateParents } from "./state-diagram-composite";
import { toStateBoundsMap } from "./state-diagram-geometry";
import type { StateDiagram, StateDiagramModel, StateDiagramState } from "./state-diagram-types";

export type StatePositionUpdate = {
  readonly stateId: string;
  readonly x: number;
  readonly y: number;
};

/**
 * ドラッグを終えた状態の位置と、離した場所で決まった所属をまとめて反映する。
 * 所属を変えると書けなくなる遷移ができるときは、位置も含めて何も変えない。
 * 中に状態がある複合状態の位置は、枠の左上に合わせる（中身がなくなっても枠がその場に残るように）。
 */
export function commitStatePositions(
  diagram: StateDiagram,
  input: {
    readonly nextParentByStateId?: ReadonlyMap<string, string | undefined>;
    readonly updates: readonly StatePositionUpdate[];
  },
): StateDiagram {
  const model = diagram.stateModel;
  if (isUnchangedCommit(model, input.updates, input.nextParentByStateId)) return diagram;
  const updateById = new Map(input.updates.map((update) => [update.stateId, update]));
  const moved: StateDiagramModel = {
    ...model,
    states: model.states.map((state) => withUpdatedPosition(state, updateById.get(state.id))),
  };
  const change = changeStateParents(moved, input.nextParentByStateId ?? new Map());
  return change.ok ? withModel(diagram, syncCompositePositions(change.model)) : diagram;
}

/** 中に状態がある複合状態の位置を、枠の左上に合わせる。 */
function syncCompositePositions(model: StateDiagramModel): StateDiagramModel {
  const boundsById = toStateBoundsMap(model);
  return {
    ...model,
    states: model.states.map((state) => {
      const bounds = boundsById.get(state.id);
      const hasChildren = model.states.some((item) => item.parentStateId === state.id);
      if (state.kind !== "composite" || !hasChildren || bounds === undefined) return state;
      if (state.position?.x === bounds.x && state.position.y === bounds.y) return state;
      return { ...state, position: { x: bounds.x, y: bounds.y } };
    }),
  };
}

function isUnchangedCommit(
  model: StateDiagramModel,
  updates: readonly StatePositionUpdate[],
  nextParentByStateId: ReadonlyMap<string, string | undefined> = new Map(),
): boolean {
  const stateById = new Map(model.states.map((state) => [state.id, state]));
  const samePositions = updates.every((update) => {
    const position = stateById.get(update.stateId)?.position;
    return position?.x === update.x && position.y === update.y;
  });
  const sameParents = [...nextParentByStateId].every(
    ([id, parentStateId]) => stateById.get(id)?.parentStateId === parentStateId,
  );
  return samePositions && sameParents;
}

function withUpdatedPosition(
  state: StateDiagramState,
  update: StatePositionUpdate | undefined,
): StateDiagramState {
  return update === undefined ? state : { ...state, position: { x: update.x, y: update.y } };
}

function withModel(diagram: StateDiagram, model: StateDiagramModel): StateDiagram {
  return { ...diagram, stateModel: model };
}
