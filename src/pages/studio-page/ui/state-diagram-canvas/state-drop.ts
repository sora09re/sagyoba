import { t } from "../../../../shared/lib/i18n";
import {
  changeStateParents,
  containsStatePoint,
  isStateAncestor,
  toStateAncestorIds,
  type StateBounds,
  type StateDiagramModel,
} from "../../../../entities/state-diagram";

type Point = { readonly x: number; readonly y: number };

export type StateDrop = {
  /** 離したときに入る複合状態。所属が変わる状態だけを持つ。 */
  readonly nextParentByStateId: ReadonlyMap<string, string>;
  /** 強調する入る先の複合状態。 */
  readonly targetStateId: string | undefined;
};

export type StateDropHint =
  | { readonly kind: "blocked"; readonly brokenTransitionCount: number }
  | { readonly kind: "enter"; readonly label: string };

const keepParentsDrop: StateDrop = { nextParentByStateId: new Map(), targetStateId: undefined };

/**
 * ドラッグした状態を離す位置から、入る複合状態を決める（フローチャートのグループと同じ決まり）。
 * - ドラッグでは、複合状態から外れない。枠が状態を追って広がる。外すのはボタンだけ。
 * - どの複合状態にも入っていない状態は、離した場所のいちばん内側の枠に入る。
 * - 複合状態の中の状態は、その中にある枠にだけ入る。
 * - 複合状態の中身をすべて動かしているときは、その複合状態も一緒に動くものとみなし、
 *   入る先の候補から外し、中の状態の所属も変えない。
 */
export function toStateDrop({
  boundsById,
  draggedStateIds,
  model,
  point,
}: {
  readonly boundsById: ReadonlyMap<string, StateBounds>;
  readonly draggedStateIds: readonly string[];
  readonly model: StateDiagramModel;
  readonly point: Point;
}): StateDrop {
  const carried = findCarriedCompositeIds(model, draggedStateIds);
  const candidates = model.states
    .filter((state) => state.kind === "composite" && !carried.has(state.id))
    .flatMap((state) => {
      const bounds = boundsById.get(state.id);
      return bounds === undefined ? [] : [{ bounds, id: state.id }];
    });
  const entered = candidates
    .filter((candidate) => containsStatePoint(candidate.bounds, point))
    .toSorted((left, right) => area(left.bounds) - area(right.bounds))[0]?.id;
  if (entered === undefined) return keepParentsDrop;
  const dragged = new Set(draggedStateIds);
  const entering = model.states.filter(({ id, parentStateId }) => {
    if (!dragged.has(id)) return false;
    if (parentStateId === undefined) return true;
    const isCarried = toStateAncestorIds(model, id).some((ancestor) => carried.has(ancestor));
    return !isCarried && isStateAncestor(model, parentStateId, entered);
  });
  return entering.length === 0
    ? keepParentsDrop
    : {
        nextParentByStateId: new Map(entering.map((state) => [state.id, entered])),
        targetStateId: entered,
      };
}

/**
 * 離すと複合状態に入るときだけ、案内の内容を返す。書けなくなる遷移ができるときは「入れません」を返す。
 */
export function toStateDropHint(
  model: StateDiagramModel,
  { nextParentByStateId, targetStateId }: StateDrop,
): StateDropHint | undefined {
  const target = model.states.find((state) => state.id === targetStateId);
  if (target === undefined) return undefined;
  const change = changeStateParents(model, nextParentByStateId);
  return change.ok
    ? { kind: "enter", label: target.label }
    : { brokenTransitionCount: change.brokenTransitionCount, kind: "blocked" };
}

/** ドラッグした状態で、中身（複合状態でない状態）がすべて動いている複合状態。 */
function findCarriedCompositeIds(
  model: StateDiagramModel,
  draggedStateIds: readonly string[],
): ReadonlySet<string> {
  if (draggedStateIds.length < 2) return new Set();
  const dragged = new Set(draggedStateIds);
  return new Set(
    model.states
      .filter((state) => state.kind === "composite")
      .filter((composite) => {
        const contents = model.states.filter(
          (state) => state.kind !== "composite" && isStateAncestor(model, composite.id, state.id),
        );
        return contents.length > 0 && contents.every((state) => dragged.has(state.id));
      })
      .map((composite) => composite.id),
  );
}

function area(bounds: StateBounds): number {
  return bounds.width * bounds.height;
}

/** ドラッグ中の案内の文。 */
export function toHintMessage(hint: StateDropHint): string {
  if (hint.kind === "enter") return t("「{0}」に入る", hint.label);
  return t("入れません：遷移が{0}件、Mermaid で書けなくなります", hint.brokenTransitionCount);
}
