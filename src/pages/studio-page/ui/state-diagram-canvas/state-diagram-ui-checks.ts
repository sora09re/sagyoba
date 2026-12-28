import type { StateDiagram } from "../../../../entities/state-diagram";
import { readCanvasStateIds, readCanvasTransitionIds } from "./state-diagram-ui-driver";

/** ブラウザテストで、保存された図と画面を比べる。 */

function summarize(diagram: StateDiagram): string {
  return JSON.stringify({
    states: diagram.stateModel.states.map((state) => [
      state.id,
      state.kind,
      state.parentStateId,
      state.position,
    ]),
    transitions: diagram.stateModel.transitions.map((item) => [
      item.id,
      item.fromStateId,
      item.toStateId,
    ]),
  });
}

/** 失敗したときに、前後の図の違いが分かるように状態と遷移を並べる。 */
export function describeChange(before: StateDiagram, after: StateDiagram): string {
  return `before: ${summarize(before)}\nafter: ${summarize(after)}`;
}

/** 画面の状態と遷移は、保存された図のものと一致する。 */
export function findCanvasMismatch(container: HTMLElement, diagram: StateDiagram): string[] {
  const model = diagram.stateModel;
  const savedStates = model.states
    .map((state) => state.id)
    .toSorted()
    .join(",");
  const savedTransitions = model.transitions
    .map((item) => item.id)
    .toSorted()
    .join(",");
  const canvasStates = readCanvasStateIds(container).join(",");
  const canvasTransitions = readCanvasTransitionIds(container).join(",");
  return [
    ...(canvasStates === savedStates
      ? []
      : [`canvas shows states [${canvasStates}] but saved [${savedStates}]`]),
    ...(canvasTransitions === savedTransitions
      ? []
      : [`canvas shows transitions [${canvasTransitions}] but saved [${savedTransitions}]`]),
  ];
}

export function isSameDiagram(left: StateDiagram, right: StateDiagram): boolean {
  return JSON.stringify({ ...left, updatedAt: "" }) === JSON.stringify({ ...right, updatedAt: "" });
}
