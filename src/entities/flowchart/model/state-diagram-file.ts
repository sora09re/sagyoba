import {
  applyPosition,
  reuseElement,
  toMatchedId,
  type DiagramFileFormat,
  type RebuildInput,
} from "./diagram-file-format";
import { byOrder, getNextOrder } from "./ordered-items";
import { toStateNodeSize, toStatePosition } from "./state-diagram-geometry";
import {
  isWrittenAsBlock,
  toStateDeclarationLine,
  toStateId,
  toStateTransitionLine,
} from "./state-diagram-mermaid";
import type { StateDiagramModel, StateDiagramState, TextDiagram } from "./types";

const emptyModel: StateDiagramModel = { states: [], transitions: [] };

export const stateDiagramFileFormat: DiagramFileFormat<TextDiagram> = {
  rebuild: (input) => ({ ...input.imported, stateModel: rebuildModel(input) }),
  toBoxes: (diagram) => {
    const model = diagram.stateModel ?? emptyModel;
    const keys = toStateKeys(model);
    const parentIds = new Set(model.states.map((state) => state.parentStateId));
    return model.states.map((state) => {
      // 中身のある複合状態の枠は、中の状態の位置で決まる。
      const isFrame = parentIds.has(state.id);
      return {
        group: keys.get(state.id) ?? state.id,
        id: state.id,
        label: state.label,
        parentId: state.parentStateId,
        position: isFrame ? undefined : toStatePosition(state),
        size: toStateNodeSize(state),
        text: JSON.stringify([
          state.parentStateId === undefined ? "" : toStateId(state.parentStateId),
          isPseudoState(state) ? state.kind : toStateDeclarationLine(state),
          isWrittenAsBlock(diagram, state) ? (state.direction ?? "frame") : "",
        ]),
      };
    });
  },
  toLinks: (diagram) => {
    const model = diagram.stateModel ?? emptyModel;
    const endpoints = new Map(
      model.states.map((state) => [
        state.id,
        isPseudoState(state) ? toPseudoKey(state) : toStateId(state.id),
      ]),
    );
    return model.transitions.map((transition) => {
      const group = `${endpoints.get(transition.fromStateId)} ${endpoints.get(transition.toStateId)}`;
      return {
        group,
        id: transition.id,
        label: transition.label ?? "",
        sourceId: transition.fromStateId,
        targetId: transition.toStateId,
        text: `${group}${toStateTransitionLine(model, transition)}`,
      };
    });
  },
  withPositions: (diagram, positions) => {
    const model = diagram.stateModel ?? emptyModel;
    return {
      ...diagram,
      stateModel: {
        ...model,
        states: model.states.map((state) => applyPosition(state, positions)),
      },
    };
  },
};

/**
 * ファイルでは、同じ階層の開始と終了をどれも `[*]` と書くので、いくつあっても1つと読まれる。
 * 今の図にある開始と終了のうち、残った遷移がつながるものと、遷移がなくファイルに書けないものは残す。
 */
function rebuildModel({
  boxes,
  current,
  imported,
  links,
}: RebuildInput<TextDiagram>): StateDiagramModel {
  const model = imported.stateModel ?? emptyModel;
  const currentModel = current?.stateModel ?? emptyModel;
  const transitions = model.transitions.map((transition) =>
    reuseElement(
      transition,
      currentModel.transitions,
      links,
      links.get(transition.id)?.isSame === true
        ? { order: transition.order }
        : {
            fromStateId: toMatchedId(transition.fromStateId, boxes),
            toStateId: toMatchedId(transition.toStateId, boxes),
          },
    ),
  );
  const connectedIds = toConnectedIds(transitions);
  const states = model.states
    .map((state) =>
      reuseElement(state, currentModel.states, boxes, {
        order: state.order,
        parentStateId:
          state.parentStateId === undefined ? undefined : toMatchedId(state.parentStateId, boxes),
      }),
    )
    .filter((state) => !isPseudoState(state) || connectedIds.has(state.id));
  const stateIds = new Set(states.map((state) => state.id));
  const frameIds = new Set(
    states.filter((state) => state.kind === "composite").map((state) => state.id),
  );
  const previouslyConnectedIds = toConnectedIds(currentModel.transitions);
  const keptStates = currentModel.states.filter(
    (state) =>
      isPseudoState(state) &&
      !stateIds.has(state.id) &&
      (state.parentStateId === undefined || frameIds.has(state.parentStateId)) &&
      (connectedIds.has(state.id) || !previouslyConnectedIds.has(state.id)),
  );
  const nextOrder = getNextOrder(states);

  return {
    states: [
      ...states,
      ...keptStates.map((state, index) => Object.assign({}, state, { order: nextOrder + index })),
    ],
    transitions,
  };
}

function toConnectedIds(transitions: StateDiagramModel["transitions"]): ReadonlySet<string> {
  return new Set(
    transitions.flatMap((transition) => [transition.fromStateId, transition.toStateId]),
  );
}

/** 位置の行に書く名前。同じ階層に開始や終了がいくつもあれば、2つ目から番号を付ける。 */
function toStateKeys(model: StateDiagramModel): ReadonlyMap<string, string> {
  const counts = new Map<string, number>();
  return new Map(
    model.states.toSorted(byOrder).map((state) => {
      if (!isPseudoState(state)) return [state.id, toStateId(state.id)] as const;
      const key = toPseudoKey(state);
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return [state.id, count === 1 ? key : `${key}_${count}`] as const;
    }),
  );
}

/** Mermaid が `[*]` に付ける名前と同じ形。 */
function toPseudoKey({ kind, parentStateId }: StateDiagramState): string {
  return `${parentStateId === undefined ? "root" : toStateId(parentStateId)}_${kind}`;
}

function isPseudoState({ kind }: StateDiagramState): boolean {
  return kind === "start" || kind === "end";
}
