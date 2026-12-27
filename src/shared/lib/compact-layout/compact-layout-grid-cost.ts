import { segmentsIntersect } from "./compact-layout-geometry";
import type { CompactDirection, Point } from "./compact-layout-types";

export type Cell = { readonly column: number; readonly row: number };

/** 箱どうしのつながり。source と target は箱の番号。free は、書かれた向きを守らなくてよいこと。 */
export type GridLink = { readonly free: boolean; readonly source: number; readonly target: number };

export type GridRules = {
  readonly cellHeight: number;
  readonly cellWidth: number;
  /** 箱ごとの、つながる箱の数。 */
  readonly degrees: readonly number[];
  readonly direction: CompactDirection;
  readonly links: readonly GridLink[];
  readonly strict: boolean;
};

/** 格子に置いたときの悪さ。小さいほど良い。 */
export function toGridCost(cells: readonly Cell[], rules: GridRules): number {
  const ends = rules.links.flatMap((link) => {
    const from = cells[link.source];
    const to = cells[link.target];
    return from === undefined || to === undefined ? [] : [{ ...link, from, to }];
  });
  let cost = toShapeCost(cells, rules);
  for (const [index, end] of ends.entries()) {
    const columns = Math.abs(end.from.column - end.to.column);
    const rows = Math.abs(end.from.row - end.to.row);
    cost += columns + rows + (columns > 0 && rows > 0 ? 1.2 : 0);
    cost += toDirectionCost(end, rules) + 3 * countPassed(end, cells);
    cost += 2.5 * ends.slice(index + 1).filter((other) => isCrossing(end, other)).length;
  }
  return cost;
}

type LinkEnds = GridLink & { readonly from: Cell; readonly to: Cell };

/** 書かれた向きに進む線は 0。読む順（右と下）の横へ出る線は軽く、逆の横や戻る線は重く数える。 */
function toDirectionCost({ free, from, to }: LinkEnds, rules: GridRules): number {
  const { forward, sideways } = toSteps(rules.direction, {
    x: to.column - from.column,
    y: to.row - from.row,
  });
  if (forward > 0) return 0;
  if (free) return forward === 0 ? 0 : 0.2;
  if (forward < 0) return rules.strict ? 6 : 2.2;
  if (rules.strict) return 3;
  return sideways > 0 ? 0.2 : 0.9;
}

/** 書かれた向きに進む量と、読む順に横へ進む量。 */
export function toSteps(direction: CompactDirection, delta: Point) {
  return {
    BT: { forward: -delta.y, sideways: delta.x },
    LR: { forward: delta.x, sideways: delta.y },
    RL: { forward: -delta.x, sideways: delta.y },
    TB: { forward: delta.y, sideways: delta.x },
  }[direction];
}

/** 線の途中にある、つながっていない箱の数。 */
function countPassed({ from, source, target, to }: LinkEnds, cells: readonly Cell[]): number {
  const deltaColumn = to.column - from.column;
  const deltaRow = to.row - from.row;
  const squared = deltaColumn ** 2 + deltaRow ** 2;
  // 隣（斜めを含む）どうしの線は、ほかの箱の上を通らない。
  if (squared <= 2) return 0;
  return cells.filter((cell, index) => {
    if (index === source || index === target) return false;
    const column = cell.column - from.column;
    const row = cell.row - from.row;
    const along = (column * deltaColumn + row * deltaRow) / squared;
    const across = Math.abs(column * deltaRow - row * deltaColumn) / Math.sqrt(squared);
    return along > 0 && along < 1 && across < 0.4;
  }).length;
}

function isCrossing(left: LinkEnds, right: LinkEnds): boolean {
  if (
    left.source === right.source ||
    left.source === right.target ||
    left.target === right.source ||
    left.target === right.target
  )
    return false;
  return segmentsIntersect(
    toPoint(left.from),
    toPoint(left.to),
    toPoint(right.from),
    toPoint(right.to),
  );
}

function toPoint(cell: Cell) {
  return { x: cell.column, y: cell.row };
}

/** 全体の縦横比と広さ、矢印の多い箱が真ん中から離れている度合い。 */
function toShapeCost(cells: readonly Cell[], rules: GridRules): number {
  const columns = cells.map((cell) => cell.column);
  const rows = cells.map((cell) => cell.row);
  const left = Math.min(...columns);
  const top = Math.min(...rows);
  const width = Math.max(...columns) - left + 1;
  const height = Math.max(...rows) - top + 1;
  const aspect = (width * rules.cellWidth) / (height * rules.cellHeight);
  const distance = Math.abs(Math.log(aspect / 1.6));
  // 書かれた向きを守るときは、長い一列でも折り返さない。
  let cost =
    0.06 * width * height +
    (rules.strict ? 0 : distance + 5 * Math.max(0, distance - Math.log(1.6)));
  for (const [index, cell] of cells.entries()) {
    const offset =
      Math.abs(cell.column - left - (width - 1) / 2) + Math.abs(cell.row - top - (height - 1) / 2);
    // つながりのない箱も、離れすぎないようにする。
    cost += offset * ((rules.degrees[index] ?? 0) >= 4 ? 0.5 : 0.02);
  }
  return cost;
}
