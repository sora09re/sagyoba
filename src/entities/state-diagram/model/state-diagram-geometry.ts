import type { StateDiagramModel, StateDiagramState } from "./types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";

export type StateBounds = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

/** 複合状態の枠と、中の状態とのあいだの余白。 */
export const compositePadding = 28;
/** 複合状態の枠の上に、名前のラベルを置くために足す高さ。 */
export const compositeLabelSpace = 24;
/** 中に状態がない複合状態の大きさ。 */
export const emptyCompositeSize = { height: 112, width: 216 } as const;

const pseudoStateSize = { height: 36, width: 36 } as const;
const choiceSize = { height: 44, width: 44 } as const;
const barSize = { height: 14, width: 112 } as const;
const stateHeight = 48;
const stateMinWidth = 120;
const stateMaxWidth = 320;
const stateInlinePadding = 40;

/** 状態の大きさ。名前の長さで幅を変える。複合状態は中身で決まるため、ここでは空のときの大きさを返す。 */
export function toStateNodeSize(
  state: Pick<StateDiagramState, "kind" | "label">,
): Pick<StateBounds, "height" | "width"> {
  if (state.kind === "start" || state.kind === "end") return pseudoStateSize;
  if (state.kind === "choice") return choiceSize;
  if (state.kind === "fork" || state.kind === "join") return barSize;
  if (state.kind === "composite") return emptyCompositeSize;
  const width = Math.min(
    stateMaxWidth,
    Math.max(stateMinWidth, toTextWidth(state.label) + stateInlinePadding),
  );
  return { height: stateHeight, width };
}

/** 位置が保存されていない状態（テンプレートなど）は、並び順から決めた位置に置く。 */
export function toStatePosition(
  state: Pick<StateDiagramState, "order" | "position">,
): TextDiagramPosition {
  return (
    state.position ?? {
      x: 72 + ((state.order - 1) % 3) * 244,
      y: 80 + Math.floor((state.order - 1) / 3) * 176,
    }
  );
}

/**
 * すべての状態の枠を求める。複合状態の枠は、中の状態（入れ子を含む）を囲む大きさにする。
 * 中に状態がない複合状態は、自分の位置に決まった大きさで置く。
 */
export function toStateBoundsMap(model: StateDiagramModel): ReadonlyMap<string, StateBounds> {
  const boundsById = new Map<string, StateBounds>();
  const childrenById = toChildrenById(model);
  const visit = (state: StateDiagramState, visiting: ReadonlySet<string>): StateBounds => {
    const cached = boundsById.get(state.id);
    if (cached !== undefined) return cached;
    const children = visiting.has(state.id) ? [] : (childrenById.get(state.id) ?? []);
    const nextVisiting = new Set([...visiting, state.id]);
    const bounds =
      state.kind === "composite" && children.length > 0
        ? toCompositeBounds(children.map((child) => visit(child, nextVisiting)))
        : { ...toStatePosition(state), ...toStateNodeSize(state) };
    boundsById.set(state.id, bounds);
    return bounds;
  };
  for (const state of model.states) visit(state, new Set());
  return boundsById;
}

export function containsStatePoint(bounds: StateBounds, point: TextDiagramPosition): boolean {
  return (
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  );
}

/** 中身の枠をまとめて囲む、複合状態の枠。 */
export function toCompositeBounds(contents: readonly StateBounds[]): StateBounds {
  const left = Math.min(...contents.map((bounds) => bounds.x));
  const top = Math.min(...contents.map((bounds) => bounds.y));
  const right = Math.max(...contents.map((bounds) => bounds.x + bounds.width));
  const bottom = Math.max(...contents.map((bounds) => bounds.y + bounds.height));
  return {
    height: bottom - top + compositePadding * 2 + compositeLabelSpace,
    width: right - left + compositePadding * 2,
    x: left - compositePadding,
    y: top - compositePadding - compositeLabelSpace,
  };
}

function toChildrenById(model: StateDiagramModel): ReadonlyMap<string, StateDiagramState[]> {
  const childrenById = new Map<string, StateDiagramState[]>();
  for (const state of model.states) {
    if (state.parentStateId === undefined) continue;
    childrenById.set(state.parentStateId, [
      ...(childrenById.get(state.parentStateId) ?? []),
      state,
    ]);
  }
  return childrenById;
}

/** 文字の幅をおおまかに見積もる。全角は半角の倍とする。 */
function toTextWidth(label: string): number {
  let width = 0;
  for (const character of label) width += (character.codePointAt(0) ?? 0) > 0xff ? 14 : 8;
  return width;
}
