import type { Cell } from "./compact-layout-grid-cost";
import type { CompactBox, CompactEdge, Point } from "./compact-layout-types";

type GridGaps = { readonly horizontalGap: number; readonly verticalGap: number };

const origin: Cell = { column: 0, row: 0 };

/** 列の幅と行の高さを中の箱に合わせ、箱の中心を列と行の真ん中に置く。間は、通る線のラベルが入るように広げる。 */
export function toCenters(
  cells: readonly Cell[],
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: GridGaps,
): ReadonlyMap<string, Point> {
  const cellById = new Map(boxes.map((box, index) => [box.id, cells[index] ?? origin] as const));
  const { columnGaps, rowGaps } = toLabelGaps(cellById, edges);
  const columns = toTrackCenters(
    cells.map((cell, index) => ({ size: boxes[index]?.width ?? 0, track: cell.column })),
    columnGaps,
    options.horizontalGap,
  );
  const rows = toTrackCenters(
    cells.map((cell, index) => ({ size: boxes[index]?.height ?? 0, track: cell.row })),
    rowGaps,
    options.verticalGap,
  );
  return new Map(
    [...cellById].map(
      ([id, cell]) => [id, { x: columns[cell.column] ?? 0, y: rows[cell.row] ?? 0 }] as const,
    ),
  );
}

/** 隣り合う列と行の間に、その間を通る線のラベルが入るための幅。 */
function toLabelGaps(cellById: ReadonlyMap<string, Cell>, edges: readonly CompactEdge[]) {
  const columnGaps = new Map<number, number>();
  const rowGaps = new Map<number, number>();
  // 同じ2つの箱の間に線が何本かあるときは、ラベルを縦に重ねて置けるだけ空ける。
  const labelHeights = new Map<string, number>();
  for (const edge of edges) {
    const from = cellById.get(edge.source) ?? origin;
    const to = cellById.get(edge.target) ?? origin;
    if (isNextTo(from, to))
      widen(columnGaps, Math.min(from.column, to.column), edge.labelWidth + 64);
    if (!isNextTo(transpose(from), transpose(to))) continue;
    const pair = [edge.source, edge.target].toSorted().join("\n");
    const labelHeight = (labelHeights.get(pair) ?? 0) + edge.labelHeight;
    labelHeights.set(pair, labelHeight);
    widen(rowGaps, Math.min(from.row, to.row), labelHeight + 56);
  }
  return { columnGaps, rowGaps };
}

/** 同じ行で、列が隣か。 */
function isNextTo(from: Cell, to: Cell): boolean {
  return from.row === to.row && Math.abs(from.column - to.column) === 1;
}

function transpose(cell: Cell): Cell {
  return { column: cell.row, row: cell.column };
}

function widen(gaps: Map<number, number>, track: number, size: number): void {
  gaps.set(track, Math.max(gaps.get(track) ?? 0, size));
}

function toTrackCenters(
  items: readonly { readonly size: number; readonly track: number }[],
  gaps: ReadonlyMap<number, number>,
  minimumGap: number,
): number[] {
  const count = Math.max(...items.map((item) => item.track)) + 1;
  const centers: number[] = [];
  let edge = 0;
  for (let track = 0; track < count; track += 1) {
    const size = Math.max(
      0,
      ...items.filter((item) => item.track === track).map((item) => item.size),
    );
    centers.push(edge + size / 2);
    edge += size + Math.max(minimumGap, gaps.get(track) ?? 0);
  }
  return centers;
}
