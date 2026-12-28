import { flowchartGroupPadding } from "./flowchart-group-geometry";
import { toFlowchartNodeSize } from "./flowchart-node-geometry";
import type { FlowSize } from "../../../shared/lib/geometry";
import type { FlowchartDiagram, FlowchartNode, FlowchartPosition } from "./types";
import { byOrder } from "../../../shared/lib/ordered-items";

type PlacementContext = {
  readonly diagram: FlowchartDiagram;
  readonly toSize: (node: FlowchartNode) => FlowSize;
};
type Rect = FlowchartPosition & { readonly height: number; readonly width: number };

const flowGap = 80;
const sideGap = 32;
const maxSideSteps = 60;

/**
 * 位置が決まっていない箱だけを、つながる箱の近くの空いた場所に置く。決まっている箱は動かさない。
 * つながる箱が先に置かれるよう、置ける箱から順に置く。
 */
export function placeNewNodes(
  diagram: FlowchartDiagram,
  placedIds: ReadonlySet<string>,
  toSize: (node: FlowchartNode) => FlowSize = toFlowchartNodeSize,
): FlowchartDiagram {
  const context: PlacementContext = { diagram, toSize };
  const placed = new Map(
    diagram.nodes.filter((node) => placedIds.has(node.id)).map((node) => [node.id, node]),
  );
  const waiting = diagram.nodes.filter((node) => !placedIds.has(node.id)).toSorted(byOrder);

  while (waiting.length > 0) {
    const connectedIndex = waiting.findIndex(
      (node) => findNeighbor(diagram, node, placed) !== undefined,
    );
    const [node] = waiting.splice(Math.max(0, connectedIndex), 1);
    placed.set(node.id, { ...node, position: findFreePosition(context, node, placed) });
  }

  return { ...diagram, nodes: diagram.nodes.map((node) => placed.get(node.id) ?? node) };
}

function findFreePosition(
  context: PlacementContext,
  node: FlowchartNode,
  placed: ReadonlyMap<string, FlowchartNode>,
): FlowchartPosition {
  const size = context.toSize(node);
  const start = toStartPosition(context, node, placed);
  const obstacles = toObstacles(context, node, placed);
  const { diagram } = context;
  const isHorizontal = diagram.direction === "LR" || diagram.direction === "RL";
  const step = (isHorizontal ? size.height : size.width) + sideGap;

  for (let index = 0; index < maxSideSteps; index += 1) {
    // 0, +1, -1, +2, -2 … の順に、流れと直角の向きへずらして探す。
    const offset = Math.ceil(index / 2) * (index % 2 === 0 ? -1 : 1) * step;
    const position = isHorizontal
      ? { x: start.x, y: start.y + offset }
      : { x: start.x + offset, y: start.y };
    if (!obstacles.some((obstacle) => isOverlapping({ ...position, ...size }, obstacle))) {
      return position;
    }
  }

  const bounds = toBounds(obstacles);
  return { x: bounds.x, y: bounds.y + bounds.height + flowGap };
}

function toStartPosition(
  context: PlacementContext,
  node: FlowchartNode,
  placed: ReadonlyMap<string, FlowchartNode>,
): FlowchartPosition {
  const neighbor = findNeighbor(context.diagram, node, placed);
  if (neighbor !== undefined) return toFlowPosition(context, node, neighbor);

  const members = [...placed.values()].filter(
    (candidate) => node.groupId !== undefined && candidate.groupId === node.groupId,
  );
  const bounds = toBounds(
    (members.length > 0 ? members : [...placed.values()]).map((item) => toRect(context, item)),
  );
  return { x: bounds.x, y: bounds.y + bounds.height + (members.length > 0 ? sideGap : flowGap) };
}

/** つながる箱から見て、図の流れの先（矢印の元につながるときは手前）の位置。 */
function toFlowPosition(
  context: PlacementContext,
  node: FlowchartNode,
  neighbor: { readonly isSource: boolean; readonly node: FlowchartNode },
): FlowchartPosition {
  const size = context.toSize(node);
  const { direction } = context.diagram;
  const base = toRect(context, neighbor.node);
  const isForward = neighbor.isSource === (direction === "TB" || direction === "LR");

  if (direction === "LR" || direction === "RL") {
    return {
      x: isForward ? base.x + base.width + flowGap : base.x - size.width - flowGap,
      y: base.y + (base.height - size.height) / 2,
    };
  }

  return {
    x: base.x + (base.width - size.width) / 2,
    y: isForward ? base.y + base.height + flowGap : base.y - size.height - flowGap,
  };
}

function findNeighbor(
  diagram: FlowchartDiagram,
  node: FlowchartNode,
  placed: ReadonlyMap<string, FlowchartNode>,
): { readonly isSource: boolean; readonly node: FlowchartNode } | undefined {
  for (const edge of diagram.edges) {
    const source = edge.to.id === node.id ? placed.get(edge.from.id) : undefined;
    if (source !== undefined) return { isSource: true, node: source };
  }
  for (const edge of diagram.edges) {
    const target = edge.from.id === node.id ? placed.get(edge.to.id) : undefined;
    if (target !== undefined) return { isSource: false, node: target };
  }
  return undefined;
}

/** 置いた箱と、この箱が入らないグループの枠。 */
function toObstacles(
  context: PlacementContext,
  node: FlowchartNode,
  placed: ReadonlyMap<string, FlowchartNode>,
): readonly Rect[] {
  const parentIds = new Map(
    (context.diagram.groups ?? []).map((group) => [group.id, group.parentGroupId]),
  );
  const ownGroupIds = new Set(toGroupChain(node.groupId, parentIds));
  const nodes = [...placed.values()];
  const groupRects = [...parentIds.keys()]
    .filter((groupId) => !ownGroupIds.has(groupId))
    .flatMap((groupId) => {
      const members = nodes.filter((candidate) =>
        toGroupChain(candidate.groupId, parentIds).includes(groupId),
      );
      return members.length === 0
        ? []
        : [expand(toBounds(members.map((item) => toRect(context, item))), flowchartGroupPadding)];
    });

  return [...nodes.map((item) => toRect(context, item)), ...groupRects];
}

function toGroupChain(
  groupId: string | undefined,
  parentIds: ReadonlyMap<string, string | undefined>,
): readonly string[] {
  const chain: string[] = [];
  let currentId = groupId;
  while (currentId !== undefined && !chain.includes(currentId)) {
    chain.push(currentId);
    currentId = parentIds.get(currentId);
  }
  return chain;
}

function toRect(context: PlacementContext, node: FlowchartNode): Rect {
  return { ...node.position, ...context.toSize(node) };
}

function toBounds(rects: readonly Rect[]): Rect {
  if (rects.length === 0) return { height: 0, width: 0, x: 0, y: 0 };
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return {
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    x,
    y,
  };
}

function expand(rect: Rect, padding: number): Rect {
  return {
    height: rect.height + padding * 2,
    width: rect.width + padding * 2,
    x: rect.x - padding,
    y: rect.y - padding,
  };
}

function isOverlapping(left: Rect, right: Rect): boolean {
  const margin = sideGap / 2;
  return (
    left.x < right.x + right.width + margin &&
    right.x < left.x + left.width + margin &&
    left.y < right.y + right.height + margin &&
    right.y < left.y + left.height + margin
  );
}
