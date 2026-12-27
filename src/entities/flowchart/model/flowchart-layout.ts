import { t } from "../../../shared/lib/i18n";
import {
  keepUntangled,
  rankCompactArrangements,
  type CompactBox,
  type CompactEdge,
} from "./compact-layout";
import { toEdgeDisplayLines } from "./c4-labels";
import { toFlowchartNodeSize, toFlowEdgeLabelSize } from "./flowchart-node-geometry";
import { flowchartGroupPadding, toFlowchartGroupTopPadding } from "./flowchart-group-geometry";
import type {
  FlowchartDiagram,
  FlowchartDirection,
  FlowchartGroup,
  FlowchartPosition,
  FlowchartNode,
} from "./types";

type LayoutBox = {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly positions: ReadonlyMap<string, FlowchartPosition>;
  readonly members: ReadonlySet<string>;
};

/**
 * 範囲の並べ方の案。score は小さいほど良い。crossings は線の交差の数、tangle はそれに線が箱の上を通る数を足した数。
 * declared は、中の枠も含めてすべて今までの並べ方（書かれた向きのまま dagre で並べる）の案であること。
 */
type ScoredBox = LayoutBox & {
  readonly crossings: number;
  readonly declared: boolean;
  readonly score: number;
  readonly tangle: number;
};

/** 枠ごとに残す案の数の上限。外側の並べ方と合わせて選ぶ。 */
const maxCombinations = 27;

export function layoutFlowchart(diagram: FlowchartDiagram): FlowchartDiagram {
  if (diagram.nodes.length === 0) return diagram;
  const [result] = layoutScope(
    diagram,
    undefined,
    { direction: diagram.direction, fixed: false },
    new Set(),
  );
  const nodes = diagram.nodes.map((node) => {
    const position = result?.positions.get(node.id) ?? node.position;
    return position.x === node.position.x && position.y === node.position.y
      ? node
      : { ...node, position };
  });
  // もう整っている図はそのまま返し、「元に戻す」の履歴を増やさない。
  return nodes.every((node, index) => node === diagram.nodes[index])
    ? diagram
    : { ...diagram, nodes };
}

/** 並べる向き。fixed は、枠に向きが書かれていて、その向きを変えないこと。 */
type ScopeDirection = { readonly direction: FlowchartDirection; readonly fixed: boolean };

/** 範囲（図の全体か枠）の並べ方の案を、良い順に返す。 */
function layoutScope(
  diagram: FlowchartDiagram,
  groupId: string | undefined,
  direction: ScopeDirection,
  ancestors: ReadonlySet<string>,
): ScoredBox[] {
  if (groupId !== undefined && ancestors.has(groupId))
    throw new Error(t("グループが循環しているため整列できません。"));
  const nextAncestors = new Set(ancestors);
  if (groupId !== undefined) nextAncestors.add(groupId);
  const groups = diagram.groups ?? [];
  const validGroups = new Set(groups.map((group) => group.id));
  const options: ScoredBox[][] = diagram.nodes
    .filter((node) => normalizeParent(node.groupId, validGroups) === groupId)
    .toSorted((a, b) => a.order - b.order)
    .map((node) => [toNodeBox(node)]);
  for (const group of groups.toSorted((a, b) => a.order - b.order)) {
    if (normalizeParent(group.parentGroupId, validGroups) !== groupId) continue;
    options.push(layoutScope(diagram, group.id, toGroupDirection(group, direction), nextAncestors));
  }
  // 中身のない枠には並べ方の案がない。入れたままだと組み合わせが0になり、図の全体が動かなくなる。
  const arrangeable = options.filter((variants) => variants.length > 0);
  const arranged = toCombinations(arrangeable).flatMap((boxes) =>
    arrangeBoxes(diagram, boxes, groupId, direction),
  );
  // 線の交差が今までより増える案は、図の全体で除く。中の枠では、外側の並べ方と合わせて良くなる案もあるので残す。
  return pickVariants(groupId === undefined ? keepUntangled(arranged) : arranged);
}

/** 枠に向きが書かれていればその向きに固定し、無ければ外側の向きを既定にして変えてよいことにする。 */
function toGroupDirection(group: FlowchartGroup, outer: ScopeDirection): ScopeDirection {
  return group.direction === undefined
    ? { direction: outer.direction, fixed: false }
    : { direction: group.direction, fixed: true };
}

/** 中の枠の案の組み合わせ。多すぎるときは、それぞれのいちばん良い案どうしと、今までの案どうしだけを使う。 */
function toCombinations(options: readonly (readonly ScoredBox[])[]): ScoredBox[][] {
  const count = options.reduce((product, list) => product * list.length, 1);
  if (count > maxCombinations)
    return [
      options.flatMap((list) => list.slice(0, 1)),
      options.flatMap((list) => list.filter((box) => box.declared).slice(0, 1)),
    ];
  return options.reduce<ScoredBox[][]>(
    (combinations, list) =>
      combinations.flatMap((combination) => list.map((box) => [...combination, box])),
    [[]],
  );
}

/**
 * いちばん良い案と、それより横長・縦長の中でいちばん良い案と、今までの案を残す。
 * 外側で縦横比を合わせやすくし、外側でも今までの並べ方と比べられるようにするため。いちばん良い案を先頭にする。
 */
function pickVariants(arranged: readonly ScoredBox[]): ScoredBox[] {
  const sorted = arranged.toSorted((left, right) => left.score - right.score);
  const best = sorted[0];
  if (best === undefined) return [];
  const aspect = toAspect(best);
  const wider = sorted.find((box) => toAspect(box) > aspect * 1.3);
  const taller = sorted.find((box) => toAspect(box) < aspect / 1.3);
  const declared = sorted.find((box) => box.declared);
  return [...new Set([best, wider, taller, declared])].filter((box) => box !== undefined);
}

function toAspect(box: LayoutBox): number {
  return box.width / Math.max(1, box.height);
}

function normalizeParent(id: string | undefined, validGroups: ReadonlySet<string>) {
  return id !== undefined && validGroups.has(id) ? id : undefined;
}

/** 箱の並べ方の案を作る。案の点は、中の枠のノードも含めた線で測るので、中の枠の点は足さない。 */
function arrangeBoxes(
  diagram: FlowchartDiagram,
  boxes: readonly ScoredBox[],
  groupId: string | undefined,
  direction: ScopeDirection,
): ScoredBox[] {
  const padding = groupId === undefined ? 80 : flowchartGroupPadding;
  const owners = new Map<string, string>();
  for (const box of boxes) for (const member of box.members) owners.set(member, box.id);
  const members = new Set(owners.keys());
  if (groupId !== undefined) members.add(`group:${groupId}`);
  return rankCompactArrangements(toCompactBoxes(diagram, boxes), toLayoutEdges(diagram, owners), {
    direction: direction.direction,
    edgesep: 24,
    leafEdges: toLeafEdges(diagram, owners),
    // 枠の中は、外側と合わせて選ぶための案なので、図の全体より小さくても（ノード3つから）向きを変えた案を作る。
    minWeight: groupId === undefined ? undefined : 3,
    nodesep: 72,
    ranksep: 96,
    rotatable: !direction.fixed,
    // 枠を折り返すと、枠の外の線が遠回りになり読みにくい。折り返すのは、ノードだけの並びに限る。
    wrappable: !direction.fixed && boxes.every((box) => box.id.startsWith("node:")),
  }).map((arrangement) => {
    const labels = new Map(
      boxes.map((box) => {
        const center = arrangement.centers.get(box.id) ?? { x: 0, y: 0 };
        return [box.id, { x: center.x + padding, y: center.y + padding }] as const;
      }),
    );
    const bounds = withGroupLabelSpace(diagram, groupId, flattenBoxes(boxes, labels, padding));
    return {
      id: `group:${groupId ?? "root"}`,
      height: bounds.height,
      positions: bounds.positions,
      width: bounds.width,
      crossings: arrangement.crossings,
      declared: arrangement.declared && boxes.every((box) => box.declared),
      members,
      score: arrangement.score,
      tangle: arrangement.tangle,
    };
  });
}

function toCompactBoxes(diagram: FlowchartDiagram, boxes: readonly LayoutBox[]): CompactBox[] {
  const sizes = new Map(diagram.nodes.map((node) => [node.id, toFlowchartNodeSize(node)] as const));
  return boxes.map((box) => ({
    height: box.height,
    id: box.id,
    leaves: [...box.positions].map(([id, position]) => ({
      height: sizes.get(id)?.height ?? 0,
      id,
      width: sizes.get(id)?.width ?? 0,
      x: position.x,
      y: position.y,
    })),
    weight: box.positions.size,
    width: box.width,
  }));
}

/** この範囲に入っているノードどうしの線。案の良し悪しを測るのに使う。 */
function toLeafEdges(diagram: FlowchartDiagram, owners: ReadonlyMap<string, string>) {
  return diagram.edges.flatMap((edge) => {
    const { from, to } = edge;
    const inScope = owners.has(`node:${from.id}`) && owners.has(`node:${to.id}`);
    return from.type === "node" && to.type === "node" && inScope
      ? [{ source: from.id, target: to.id }]
      : [];
  });
}

/** 線を、この範囲で並べる箱どうしの線にする。両端が同じ箱の中にある線は除く。 */
function toLayoutEdges(
  diagram: FlowchartDiagram,
  owners: ReadonlyMap<string, string>,
): CompactEdge[] {
  return diagram.edges
    .toSorted((a, b) => a.order - b.order)
    .flatMap((edge) => {
      const { from, to } = edge;
      const source = owners.get(`${from.type}:${from.id}`);
      const target = owners.get(`${to.type}:${to.id}`);
      if (source === undefined || target === undefined || source === target) return [];
      const label = toEdgeLabelSize(edge);
      return [{ id: edge.id, labelHeight: label.height, labelWidth: label.width, source, target }];
    });
}

function toNodeBox(node: FlowchartNode): ScoredBox {
  return {
    crossings: 0,
    declared: true,
    score: 0,
    tangle: 0,
    id: `node:${node.id}`,
    ...toFlowchartNodeSize(node),
    positions: new Map([[node.id, { x: 0, y: 0 }]]),
    members: new Set([`node:${node.id}`]),
  };
}

function flattenBoxes(
  boxes: readonly LayoutBox[],
  labels: ReadonlyMap<string, FlowchartPosition>,
  padding: number,
) {
  const positions = new Map<string, FlowchartPosition>();
  let width = padding * 2;
  let height = padding * 2;
  for (const box of boxes) {
    const label = labels.get(box.id);
    if (label === undefined) continue;
    const x = label.x - box.width / 2;
    const y = label.y - box.height / 2;
    width = Math.max(width, x + box.width + padding);
    height = Math.max(height, y + box.height + padding);
    for (const [id, position] of box.positions)
      positions.set(id, { x: x + position.x, y: y + position.y });
  }
  return { positions, width, height };
}

/**
 * キャンバスと同じく、ラベルが折り返して高い枠は上の余白を広げる。中身を下げ、その分だけ枠を高くする。
 */
function withGroupLabelSpace(
  diagram: FlowchartDiagram,
  groupId: string | undefined,
  bounds: ReturnType<typeof flattenBoxes>,
): ReturnType<typeof flattenBoxes> {
  const group = diagram.groups?.find((candidate) => candidate.id === groupId);

  if (group === undefined) return bounds;

  const extra =
    toFlowchartGroupTopPadding(group, diagram.groups ?? [], diagram.mode, bounds.width) -
    flowchartGroupPadding;

  if (extra <= 0) return bounds;

  return {
    height: bounds.height + extra,
    positions: new Map(
      [...bounds.positions].map(([id, position]) => [id, { x: position.x, y: position.y + extra }]),
    ),
    width: bounds.width,
  };
}

/** 矢印のラベルの大きさ。キャンバスと同じ幅で折り返し、技術を次の行に書く分も高くする。 */
function toEdgeLabelSize(edge: Parameters<typeof toEdgeDisplayLines>[0]) {
  return toFlowEdgeLabelSize(toEdgeDisplayLines(edge));
}
