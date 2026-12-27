import { t } from "../i18n";
import { toGridCost, type Cell, type GridLink, type GridRules } from "./compact-layout-grid-cost";
import { toCenters } from "./compact-layout-grid-place";
import type { CompactBox, CompactDirection, CompactEdge, Point } from "./compact-layout-types";

/**
 * 箱を格子の列と行にそろえて置く並べ方の案。列と行の中では箱の中心がそろうので、線が縦横にまっすぐ通りやすい。
 * いくつかの置き方から始め、箱を動かすか入れ替えるかで良くなる限り直す。乱数は使わないので、結果は毎回同じになる。
 */

export type GridOptions = {
  readonly direction: CompactDirection;
  readonly horizontalGap: number;
  /** 書かれた向きを守るか（向きに逆らう置き方を、強く避ける）。 */
  readonly strict: boolean;
  readonly verticalGap: number;
};

/** 箱が多いと探すのに時間がかかるので、この数までの並びで使う。 */
const maxBoxes = 48;
const maxSweeps = 12;
const maxWork = 60_000_000;
/** 矢印がこの数以上ある箱（ハブ）の先は、上下左右のどこに置いてもよいことにする。 */
const hubDegree = 4;

export function toGridCandidates(
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  starts: readonly ReadonlyMap<string, Point>[],
  options: GridOptions,
): ReadonlyMap<string, Point>[] {
  if (boxes.length < 2 || boxes.length > maxBoxes || edges.length === 0) return [];
  const rules = toRules(boxes, edges, options);
  const cellStarts = [...starts.map((centers) => toCells(centers)), toGrownCells(rules)];
  return cellStarts.map((cells) => toCenters(improve(cells, rules), boxes, edges, options));
}

function toRules(
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: GridOptions,
): GridRules {
  const indexes = new Map(boxes.map((box, index) => [box.id, index] as const));
  const links = new Map<string, GridLink>();
  // 戻る線は外側を回り込めるので、箱の置き方には数えない。
  for (const edge of edges.filter(({ backward }) => backward !== true)) {
    const source = indexes.get(edge.source);
    const target = indexes.get(edge.target);
    if (source === undefined || target === undefined || source === target) continue;
    const key = `${source}:${target}`;
    if (!links.has(key)) links.set(key, { free: false, source, target });
  }
  const list = [...links.values()];
  const degrees = boxes.map(
    (_, index) =>
      new Set(
        list.flatMap((link) => {
          if (link.source === index) return [link.target];
          return link.target === index ? [link.source] : [];
        }),
      ).size,
  );
  return {
    cellHeight: average(boxes.map((box) => box.height)) + options.verticalGap,
    cellWidth: average(boxes.map((box) => box.width)) + options.horizontalGap,
    degrees,
    direction: options.direction,
    links: list.map(({ free, source, target }) => ({
      free:
        free ||
        (!options.strict && Math.max(degrees[source] ?? 0, degrees[target] ?? 0) >= hubDegree),
      source,
      target,
    })),
    strict: options.strict,
  };
}

/** 別の並べ方の中心の位置を、近いものどうしで列と行にまとめる。重なった箱は、空いている隣へずらす。 */
function toCells(centers: ReadonlyMap<string, Point>): Cell[] {
  const points = [...centers.values()];
  const columns = toTracks(points.map((point) => point.x));
  const rows = toTracks(points.map((point) => point.y));
  const cells: Cell[] = [];
  const used = new Set<string>();
  for (const point of points) {
    const row = rows.get(point.y) ?? 0;
    let column = columns.get(point.x) ?? 0;
    while (used.has(`${column}:${row}`)) column += 1;
    used.add(`${column}:${row}`);
    cells.push({ column, row });
  }
  return compress(cells);
}

/** 近い値（60px 以内）を、同じ列や行とみなす。 */
function toTracks(values: readonly number[]): ReadonlyMap<number, number> {
  const tracks = new Map<number, number>();
  let track = -1;
  let start = -Infinity;
  for (const value of [...new Set(values)].toSorted((left, right) => left - right)) {
    if (value - start > 60) {
      track += 1;
      start = value;
    }
    tracks.set(value, track);
  }
  return tracks;
}

/** 矢印の多い箱を真ん中に置き、つながる箱を1つずつ、いちばん良い隣に足していく。 */
function toGrownCells(rules: GridRules): Cell[] {
  const count = rules.degrees.length;
  const placed = new Map<number, Cell>();
  while (placed.size < count) {
    const next = pickNext(rules, placed);
    const spots = placed.size === 0 ? [{ column: 0, row: 0 }] : toOpenCells([...placed.values()]);
    const best = pickBest(spots, (cell) => {
      const trial = new Map(placed).set(next, cell);
      const ids = [...trial.keys()];
      const links = rules.links.filter(
        ({ source, target }) => trial.has(source) && trial.has(target),
      );
      return toGridCost([...trial.values()], {
        ...rules,
        degrees: ids.map((id) => rules.degrees[id] ?? 0),
        links: links.map(({ free, source, target }) => ({
          free,
          source: ids.indexOf(source),
          target: ids.indexOf(target),
        })),
      });
    });
    placed.set(next, best);
  }
  return compress(Array.from({ length: count }, (_, index) => placed.get(index) ?? origin));
}

const origin: Cell = { column: 0, row: 0 };

/** 置いた箱といちばん多くつながる箱。同じなら矢印の多い箱。 */
function pickNext(rules: GridRules, placed: ReadonlyMap<number, Cell>): number {
  const rest = rules.degrees.map((_, index) => index).filter((index) => !placed.has(index));
  return pickBest(rest, (index) => {
    const linked = rules.links.filter(
      ({ source, target }) =>
        (source === index && placed.has(target)) || (target === index && placed.has(source)),
    ).length;
    return -(linked * 100 + (rules.degrees[index] ?? 0));
  });
}

function toOpenCells(cells: readonly Cell[]): Cell[] {
  const used = new Set(cells.map((cell) => `${cell.column}:${cell.row}`));
  return toArea(cells).filter((cell) => !used.has(`${cell.column}:${cell.row}`));
}

/** 使っている範囲と、その1つ外側。 */
function toArea(cells: readonly Cell[]): Cell[] {
  const columns = cells.map((cell) => cell.column);
  const rows = cells.map((cell) => cell.row);
  const firstColumn = Math.min(...columns) - 1;
  const firstRow = Math.min(...rows) - 1;
  const columnCount = Math.max(...columns) - firstColumn + 2;
  const rowCount = Math.max(...rows) - firstRow + 2;
  return Array.from({ length: columnCount * rowCount }, (_, index) => ({
    column: firstColumn + (index % columnCount),
    row: firstRow + Math.floor(index / columnCount),
  }));
}

function pickBest<T>(items: readonly T[], toCost: (item: T) => number): T {
  const [first, ...rest] = items.map((item) => ({ cost: toCost(item), item }));
  if (first === undefined) throw new Error(t("置ける場所がありません。"));
  return rest.reduce((best, next) => (next.cost < best.cost - 1e-9 ? next : best), first).item;
}

/** 箱を1つずつ、空いている場所へ動かすか、ほかの箱と入れ替えて、良くなる限り続ける。 */
function improve(start: readonly Cell[], rules: GridRules): Cell[] {
  const workPerTrial = rules.links.length * (rules.links.length + rules.degrees.length) + 1;
  let remaining = Math.floor(maxWork / workPerTrial);
  let cells = [...start];
  let cost = toGridCost(cells, rules);
  for (let sweep = 0; sweep < maxSweeps; sweep += 1) {
    const before = cost;
    for (const index of cells.keys()) {
      const trials = toTrials(cells, index);
      remaining -= trials.length;
      if (remaining < 0) return cells;
      cells = compress(pickBest(trials, (trial) => toGridCost(trial, rules)));
    }
    cost = toGridCost(cells, rules);
    if (cost > before - 1e-6) break;
  }
  return cells;
}

/** 今の置き方と、1つの箱をそれぞれの場所へ動かした置き方。 */
function toTrials(cells: readonly Cell[], index: number): Cell[][] {
  return [[...cells], ...toArea(cells).map((cell) => moveTo(cells, index, cell))];
}

/** 箱を動かす。その場所に箱があれば入れ替える。 */
function moveTo(cells: readonly Cell[], index: number, to: Cell): Cell[] {
  const from = cells[index] ?? origin;
  return cells.map((cell, other) => {
    if (other === index) return to;
    return cell.column === to.column && cell.row === to.row ? from : cell;
  });
}

/** 箱のない列と行を詰める。 */
function compress(cells: readonly Cell[]): Cell[] {
  const columns = toDense(cells.map((cell) => cell.column));
  const rows = toDense(cells.map((cell) => cell.row));
  return cells.map((cell) => ({
    column: columns.get(cell.column) ?? 0,
    row: rows.get(cell.row) ?? 0,
  }));
}

function average(sizes: readonly number[]): number {
  return sizes.reduce((sum, size) => sum + size, 0) / Math.max(1, sizes.length);
}

/** 使われている番号だけを、0 から順に振り直す。 */
function toDense(values: readonly number[]): ReadonlyMap<number, number> {
  return new Map(
    [...new Set(values)]
      .toSorted((left, right) => left - right)
      .map((value, index) => [value, index] as const),
  );
}
