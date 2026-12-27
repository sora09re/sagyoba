import {
  findUnwritableTransitionIds,
  toStateAncestorIds,
  toStateTransitionScope,
} from "./state-diagram-scope";
import type { StateDiagram, StateDiagramModel, StateDiagramState } from "./state-diagram-types";

export type StateDiagramElementKind = "states" | "transitions";

/**
 * 状態遷移図の中の参照が壊れていないかを調べ、見つかった問題を文で返す。問題がなければ空の配列を返す。
 * - ID が重複していない。
 * - parentStateId は、存在する複合状態を指す。
 * - 親子に循環がない。
 * - 遷移の両端は、存在する状態を指す。
 * - 遷移は Mermaid に書ける（別々の複合状態の中どうしをつながない など）。
 */
export function findStateDiagramIntegrityViolations(diagram: StateDiagram): string[] {
  const model = diagram.stateModel;
  const stateById = new Map(model.states.map((state) => [state.id, state]));
  return [
    ...findDuplicateIds("state", model.states),
    ...findDuplicateIds("transition", model.transitions),
    ...model.states.flatMap((state) => findParentViolations(model, stateById, state)),
    ...model.transitions.flatMap((transition) =>
      [transition.fromStateId, transition.toStateId].flatMap((id) =>
        stateById.has(id) ? [] : [`transition ${transition.id} points to missing state ${id}`],
      ),
    ),
    ...findUnwritableTransitionIds(model).map((id) => `transition ${id} cannot be written`),
  ];
}

/**
 * 前の図から次の図への変化で、消えた要素が戻っていないかを調べる。
 * ID は空いている番号を使い回すため、ID だけでは判断しない。前からある遷移が、新しく現れた状態に
 * つながっていたら、消えたものが戻ったとみなす。`creatableKinds` には、その操作で作ってよい要素を渡す。
 */
export function findResurrectedStateElements(
  before: StateDiagram,
  after: StateDiagram,
  creatableKinds: readonly StateDiagramElementKind[],
): string[] {
  const beforeModel = before.stateModel;
  const afterModel = after.stateModel;
  const beforeStateIds = new Set(beforeModel.states.map((state) => state.id));
  const beforeTransitionById = new Map(beforeModel.transitions.map((item) => [item.id, item]));
  const addedStates = afterModel.states.filter((state) => !beforeStateIds.has(state.id));
  const addedTransitions = afterModel.transitions.filter(
    (transition) => !beforeTransitionById.has(transition.id),
  );
  const unexpected = [
    ...(addedStates.length > 0 && !creatableKinds.includes("states")
      ? [
          `states appeared without being created: ${addedStates.map((state) => state.id).join(", ")}`,
        ]
      : []),
    ...(addedTransitions.length > 0 && !creatableKinds.includes("transitions")
      ? [
          `transitions appeared without being created: ${addedTransitions.map((item) => item.id).join(", ")}`,
        ]
      : []),
  ];
  const addedStateIds = new Set(addedStates.map((state) => state.id));
  const stale = afterModel.transitions.flatMap((transition) => {
    const previous = beforeTransitionById.get(transition.id);
    if (previous === undefined) return [];
    const reconnected = [transition.fromStateId, transition.toStateId].some((id) =>
      addedStateIds.has(id),
    );
    return reconnected ? [`transition ${transition.id} came back with a new state`] : [];
  });
  return [...unexpected, ...stale];
}

/**
 * Mermaid に書き出して読み込み直したときに保たれる構造。読み込み直した図と比べるために使う。
 * - 開始・終了（[*]）は書いた場所の複合状態ごとに1つにまとまり、遷移がなければ消えるため、
 *   状態の一覧には入れず、遷移の端として「どの複合状態の開始・終了か」だけを残す。
 * - 分岐・フォーク・結合には名前がないため、名前を比べない。中に書くものがない複合状態は
 *   Mermaid では空のブロックを描けないため、ふつうの状態として書く。そのためふつうの状態とみなす。位置と並び順は比べない。
 */
export function toStateDiagramStructure(diagram: StateDiagram) {
  const model = diagram.stateModel;
  const stateById = new Map(model.states.map((state) => [state.id, state]));
  // 複合状態は、中に書く行（状態の宣言か、中に書く遷移）があるときだけブロックとして書き出される。
  const hasChildren = (id: string) =>
    model.states.some(
      (state) => state.parentStateId === id && state.kind !== "start" && state.kind !== "end",
    ) ||
    model.transitions.some((transition) => {
      const scope = toStateTransitionScope(model, transition.fromStateId, transition.toStateId);
      return scope.ok && scope.scopeStateId === id;
    });
  const toKey = (id: string) => {
    const state = stateById.get(id);
    if (state?.kind === "start" || state?.kind === "end") {
      return `[*]${state.kind}@${state.parentStateId ?? "root"}`;
    }
    return id;
  };
  return {
    states: model.states
      .filter((state) => state.kind !== "start" && state.kind !== "end")
      .map((state) => toStateStructure(state, hasChildren(state.id)))
      .toSorted((left, right) => left.id.localeCompare(right.id)),
    transitions: model.transitions
      .map((transition) => ({
        action: toOptionalText(transition.action),
        from: toKey(transition.fromStateId),
        guard: toOptionalText(transition.guard),
        label: toOptionalText(transition.label),
        to: toKey(transition.toStateId),
      }))
      // 遷移は複合状態ごとに書くため、読み込み直すと並び順が変わる。順は比べない。
      .toSorted((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
  };
}

function toStateStructure(state: StateDiagramState, hasChildren: boolean) {
  const isComposite = state.kind === "composite" && hasChildren;
  const isUnnamed = state.kind === "choice" || state.kind === "fork" || state.kind === "join";
  return {
    direction: isComposite ? state.direction : undefined,
    id: state.id,
    kind: state.kind === "composite" && !hasChildren ? "state" : state.kind,
    label: isUnnamed ? undefined : state.label,
    parentStateId: state.parentStateId,
  };
}

function findParentViolations(
  model: StateDiagramModel,
  stateById: ReadonlyMap<string, StateDiagramState>,
  state: StateDiagramState,
): string[] {
  if (state.parentStateId === undefined) return [];
  const parent = stateById.get(state.parentStateId);
  if (parent === undefined)
    return [`state ${state.id} points to missing parent ${state.parentStateId}`];
  if (parent.kind !== "composite")
    return [`state ${state.id} has a non-composite parent ${parent.id}`];
  return toStateAncestorIds(model, state.id).includes(state.id)
    ? [`state ${state.id} is part of a parent cycle`]
    : [];
}

function findDuplicateIds(kind: string, items: readonly { readonly id: string }[]): string[] {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    if (seen.has(item.id)) return [`duplicate ${kind} id ${item.id}`];
    seen.add(item.id);
    return [];
  });
}

function toOptionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}
