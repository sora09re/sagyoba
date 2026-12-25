import { arrangeCompact } from "./compact-layout";
import { toStateModel } from "./state-diagram-editing";
import { compositePadding, toCompositeLabelSpace, toStateNodeSize } from "./state-diagram-geometry";
import type {
  StateDiagramDirection,
  StateDiagramModel,
  StateDiagramState,
  TextDiagram,
  TextDiagramPosition,
} from "./types";

type LayoutBox = {
  readonly height: number;
  readonly id: string;
  /** 箱の左上を原点とした、中の状態（複合状態は枠の左上）の位置。 */
  readonly positions: ReadonlyMap<string, TextDiagramPosition>;
  readonly width: number;
};

const rootMargin = 80;

/** 並べる向き。fixed は、図に向きが書かれていて、変えてはいけないこと。 */
type ScopeDirection = { readonly direction: StateDiagramDirection; readonly fixed: boolean };

/**
 * 状態を自動で並べる。複合状態の中は、その中だけで並べてから1つの箱として外側に並べる（入れ子に対応）。
 * 複合状態の枠は中身から決まるため、複合状態の位置は枠の左上にそろえる。
 */
export function layoutStateDiagram(diagram: TextDiagram): TextDiagram {
  const model = toStateModel(diagram);
  if (model.states.length === 0) return diagram;
  const root = layoutScope(model, undefined, { direction: "TB", fixed: false }, new Set());
  return {
    ...diagram,
    stateModel: {
      ...model,
      states: model.states.map((state) => withLaidOutPosition(state, root.positions.get(state.id))),
    },
  };
}

function withLaidOutPosition(
  state: StateDiagramState,
  laidOut: TextDiagramPosition | undefined,
): StateDiagramState {
  if (laidOut === undefined) return state;
  return { ...state, position: { x: laidOut.x + rootMargin, y: laidOut.y + rootMargin } };
}

function layoutScope(
  model: StateDiagramModel,
  scopeStateId: string | undefined,
  direction: ScopeDirection,
  ancestors: ReadonlySet<string>,
): Pick<LayoutBox, "height" | "positions" | "width"> {
  const nextAncestors = new Set(ancestors);
  if (scopeStateId !== undefined) nextAncestors.add(scopeStateId);
  const boxes = model.states
    .filter((state) => state.parentStateId === scopeStateId && !nextAncestors.has(state.id))
    .toSorted((left, right) => left.order - right.order)
    .map((state) => toStateBox(model, state, direction, nextAncestors));
  return arrangeBoxes(model, boxes, direction);
}

function toStateBox(
  model: StateDiagramModel,
  state: StateDiagramState,
  direction: ScopeDirection,
  ancestors: ReadonlySet<string>,
): LayoutBox {
  const hasChildren = model.states.some((item) => item.parentStateId === state.id);
  if (state.kind !== "composite" || !hasChildren) {
    return {
      ...toStateNodeSize(state),
      id: state.id,
      positions: new Map([[state.id, { x: 0, y: 0 }]]),
    };
  }
  const inner = layoutScope(model, state.id, toCompositeDirection(state, direction), ancestors);
  const offsetX = compositePadding;
  const labelSpace = toCompositeLabelSpace(state.label);
  const offsetY = compositePadding + labelSpace;
  const positions = new Map<string, TextDiagramPosition>([[state.id, { x: 0, y: 0 }]]);
  for (const [id, position] of inner.positions) {
    positions.set(id, { x: position.x + offsetX, y: position.y + offsetY });
  }
  return {
    height: inner.height + compositePadding * 2 + labelSpace,
    id: state.id,
    positions,
    width: inner.width + compositePadding * 2,
  };
}

/** 複合状態に向きが書かれていればその向きに固定し、無ければ外側の向きを既定にして変えてよいことにする。 */
function toCompositeDirection(state: StateDiagramState, outer: ScopeDirection): ScopeDirection {
  return state.direction === undefined
    ? { direction: outer.direction, fixed: false }
    : { direction: state.direction, fixed: true };
}

/** 箱を並べ、左上を原点とした位置にそろえる。 */
function arrangeBoxes(
  model: StateDiagramModel,
  boxes: readonly LayoutBox[],
  { direction, fixed }: ScopeDirection,
): Pick<LayoutBox, "height" | "positions" | "width"> {
  if (boxes.length === 0) return { height: 0, positions: new Map(), width: 0 };
  const owners = new Map(
    boxes.flatMap((box) => [...box.positions.keys()].map((id) => [id, box.id] as const)),
  );
  const edges = toBoxEdges(model, owners);
  const backEdgeIds = findBackEdgeIds(boxes, edges, toStartBoxIds(model, owners));
  const centers = arrangeCompact(
    boxes,
    edges.map(({ id, labelHeight, source, target }) => ({
      // 戻る遷移は、段を決めるときに数えない。
      backward: backEdgeIds.has(id),
      id,
      labelHeight,
      labelWidth: 72,
      source,
      target,
    })),
    {
      direction,
      edgesep: 24,
      leafEdges: edges.filter((edge) => !backEdgeIds.has(edge.id)),
      nodesep: 56,
      ranksep: 72,
      rotatable: !fixed,
      wrappable: !fixed,
    },
  );
  return flattenBoxes(boxes, centers);
}

type BoxEdge = {
  readonly id: string;
  readonly labelHeight: number;
  readonly source: string;
  readonly target: string;
};

function toBoxEdges(model: StateDiagramModel, owners: ReadonlyMap<string, string>): BoxEdge[] {
  const edges = model.transitions
    .toSorted((left, right) => left.order - right.order)
    .flatMap((transition) => {
      const source = owners.get(transition.fromStateId);
      const target = owners.get(transition.toStateId);
      if (source === undefined || target === undefined || source === target) return [];
      const { action = "", guard = "", id, label = "" } = transition;
      const extraLines = `${label}${guard}${action}`.split("\n").length - 1;
      return [{ extraLines, id, pair: [source, target].toSorted().join("\n"), source, target }];
    });
  const linesByPair = new Map<string, number>();
  for (const { extraLines, pair } of edges) {
    const placed = linesByPair.get(pair);
    // 同じ2つの箱の間の2つ目からのラベルは、線の真ん中から下へずらして置く。
    // 真ん中を保ったまま下に場所を作るには、間を2倍広げる。
    linesByPair.set(pair, placed === undefined ? extraLines : placed + extraLines * 2);
  }
  return edges.map(({ id, pair, source, target }) => ({
    id,
    labelHeight: 24 + (linesByPair.get(pair) ?? 0) * 19,
    source,
    target,
  }));
}

/** 開始（[*]）を含む箱。ここから順にたどって、どの遷移が戻る遷移かを決める。 */
function toStartBoxIds(model: StateDiagramModel, owners: ReadonlyMap<string, string>): string[] {
  return model.states.flatMap((state) => {
    const owner = owners.get(state.id);
    return state.kind === "start" && owner !== undefined ? [owner] : [];
  });
}

/**
 * 開始から（なければ並び順の先頭から）深さ優先でたどり、たどっている途中の箱へ戻る遷移を
 * 「戻る遷移」とする。これらを除くと、遷移の向きに沿って段を決められる。
 */
function findBackEdgeIds(
  boxes: readonly Pick<LayoutBox, "id">[],
  edges: readonly BoxEdge[],
  startBoxIds: readonly string[],
): ReadonlySet<string> {
  const outgoing = new Map<string, BoxEdge[]>();
  for (const edge of edges) outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge]);
  const visited = new Set<string>();
  const onPath = new Set<string>();
  const backEdgeIds = new Set<string>();
  const visit = (boxId: string) => {
    visited.add(boxId);
    onPath.add(boxId);
    for (const edge of outgoing.get(boxId) ?? []) {
      if (onPath.has(edge.target)) backEdgeIds.add(edge.id);
      else if (!visited.has(edge.target)) visit(edge.target);
    }
    onPath.delete(boxId);
  };
  for (const boxId of [...startBoxIds, ...boxes.map((box) => box.id)]) {
    if (!visited.has(boxId)) visit(boxId);
  }
  return backEdgeIds;
}

function flattenBoxes(
  boxes: readonly LayoutBox[],
  labels: ReadonlyMap<string, TextDiagramPosition>,
): Pick<LayoutBox, "height" | "positions" | "width"> {
  const placed = boxes.map((box) => {
    const center = labels.get(box.id) ?? { x: 0, y: 0 };
    return { box, x: center.x - box.width / 2, y: center.y - box.height / 2 };
  });
  const left = Math.min(...placed.map((item) => item.x));
  const top = Math.min(...placed.map((item) => item.y));
  const positions = new Map<string, TextDiagramPosition>();
  let width = 0;
  let height = 0;
  for (const { box, x, y } of placed) {
    width = Math.max(width, x - left + box.width);
    height = Math.max(height, y - top + box.height);
    for (const [id, position] of box.positions) {
      positions.set(id, { x: x - left + position.x, y: y - top + position.y });
    }
  }
  return { height, positions, width };
}
