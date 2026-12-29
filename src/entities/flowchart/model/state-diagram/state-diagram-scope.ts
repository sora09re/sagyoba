import { t } from "../../../../shared/lib/i18n";
import type { StateDiagramModel, StateDiagramState } from "../studio-file/types";

/**
 * 遷移を Mermaid に書けるかどうかの決まり。
 *
 * Mermaid では、別々の複合状態の中にある状態どうしを遷移でつなげない
 * （https://mermaid.js.org/syntax/stateDiagram.html の Composite states）。
 * ここでは次のように決める。
 * - 両端の親（parentStateId）が同じなら、その複合状態の中に書く。
 * - 片方の親が、もう片方の親の祖先（ルートを含む）なら、ルートに書く。
 *   Mermaid はルートに書いた遷移では状態の所属を変えず、正しく描ける。
 *   複合状態の中に書くと、中で初めて名前が出た状態をその複合状態へ移してしまうため、ルートに書く。
 * - どちらの親も、もう片方の祖先でなければ「別々の複合状態の中どうし」なので書けない。
 * - 開始・終了（[*]）は書いた場所の複合状態のものになるため、書く場所が自分の親と同じときだけ書ける。
 * - 開始へ入る遷移と、終了から出る遷移は書けない（[*] の向きで開始か終了かが決まるため）。
 */
export type StateTransitionProblem = "crossComposite" | "endSource" | "missing" | "startTarget";

export type StateTransitionScope =
  | { readonly ok: true; readonly scopeStateId: string | undefined }
  | { readonly ok: false; readonly problem: StateTransitionProblem };

export const stateTransitionProblemMessage = {
  crossComposite: t("Mermaid では、別々の複合状態の中どうしはつなげません"),
  endSource: t("終了（[*]）から遷移は出せません"),
  missing: t("つなぐ状態が見つかりません"),
  startTarget: t("開始（[*]）へ遷移は入れられません"),
} as const satisfies Record<StateTransitionProblem, string>;

/** 状態の祖先（親、親の親…）の ID を内側から順に返す。ルートは含めない。 */
export function toStateAncestorIds(model: StateDiagramModel, stateId: string): string[] {
  const ancestors: string[] = [];
  let current = model.states.find((state) => state.id === stateId);
  while (current?.parentStateId !== undefined && !ancestors.includes(current.parentStateId)) {
    ancestors.push(current.parentStateId);
    const parentId: string = current.parentStateId;
    current = model.states.find((state) => state.id === parentId);
  }
  return ancestors;
}

/** ancestorId が stateId の祖先なら true。 */
export function isStateAncestor(
  model: StateDiagramModel,
  ancestorId: string,
  stateId: string,
): boolean {
  return toStateAncestorIds(model, stateId).includes(ancestorId);
}

/** 遷移を書く場所（複合状態の ID、ルートは undefined）を決める。書けないときは理由を返す。 */
export function toStateTransitionScope(
  model: StateDiagramModel,
  fromStateId: string,
  toStateId: string,
): StateTransitionScope {
  const from = model.states.find((state) => state.id === fromStateId);
  const to = model.states.find((state) => state.id === toStateId);
  if (from === undefined || to === undefined) return { ok: false, problem: "missing" };
  if (to.kind === "start") return { ok: false, problem: "startTarget" };
  if (from.kind === "end") return { ok: false, problem: "endSource" };
  return toNestedScope(model, from, to);
}

function toNestedScope(
  model: StateDiagramModel,
  from: StateDiagramState,
  to: StateDiagramState,
): StateTransitionScope {
  if (!areNestedScopes(model, from.parentStateId, to.parentStateId)) {
    return { ok: false, problem: "crossComposite" };
  }
  const scopeStateId = from.parentStateId === to.parentStateId ? from.parentStateId : undefined;
  if (!fitsPseudoScope(from, scopeStateId) || !fitsPseudoScope(to, scopeStateId)) {
    return { ok: false, problem: "crossComposite" };
  }
  return { ok: true, scopeStateId };
}

export function canConnectStates(
  model: StateDiagramModel,
  fromStateId: string,
  toStateId: string,
): boolean {
  return toStateTransitionScope(model, fromStateId, toStateId).ok;
}

/** Mermaid に書けない遷移の ID を返す。 */
export function findUnwritableTransitionIds(model: StateDiagramModel): string[] {
  return model.transitions
    .filter((transition) => !canConnectStates(model, transition.fromStateId, transition.toStateId))
    .map((transition) => transition.id);
}

/** 編集の前は書けたのに、編集の後は書けなくなる遷移の数。 */
export function countNewlyUnwritableTransitions(
  before: StateDiagramModel,
  after: StateDiagramModel,
): number {
  const unwritableBefore = new Set(findUnwritableTransitionIds(before));
  return findUnwritableTransitionIds(after).filter((id) => !unwritableBefore.has(id)).length;
}

/** 片方の親がもう片方の親と同じか、その祖先（ルートを含む）なら true。 */
function areNestedScopes(
  model: StateDiagramModel,
  left: string | undefined,
  right: string | undefined,
): boolean {
  if (left === right || left === undefined || right === undefined) return true;
  return isStateAncestor(model, left, right) || isStateAncestor(model, right, left);
}

function fitsPseudoScope(state: StateDiagramState, scopeStateId: string | undefined): boolean {
  return (state.kind !== "start" && state.kind !== "end") || state.parentStateId === scopeStateId;
}
