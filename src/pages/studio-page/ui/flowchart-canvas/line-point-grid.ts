import type { FlowPoint } from "../../../../entities/flowchart";

type Box = FlowPoint & { readonly height: number; readonly width: number };
type LinePoints = { readonly id: string; readonly points: readonly FlowPoint[] };
type GridPoint = FlowPoint & { readonly id: string };

const cellSize = 64;

/**
 * 線の上の点を、升目に分けて持つ。
 * 名前の候補ごとに図のすべての点を調べると、線の数の2乗で遅くなるので、箱にかかる升だけを調べる。
 */
export function createLinePointGrid(lines: readonly LinePoints[]) {
  const cells = new Map<string, GridPoint[]>();
  for (const { id, points } of lines) {
    for (const { x, y } of points) {
      const key = toKey(toCell(x), toCell(y));
      const cell = cells.get(key);
      if (cell === undefined) cells.set(key, [{ id, x, y }]);
      else cell.push({ id, x, y });
    }
  }

  /** 箱の中（辺の上は除く）にある、ownId のほかの線の点の数。 */
  return (box: Box, ownId: string): number => {
    let count = 0;
    for (let column = toCell(box.x); column <= toCell(box.x + box.width); column += 1) {
      for (let row = toCell(box.y); row <= toCell(box.y + box.height); row += 1) {
        const points = cells.get(toKey(column, row)) ?? [];
        count += points.filter((point) => point.id !== ownId && contains(box, point)).length;
      }
    }
    return count;
  };
}

function toCell(position: number): number {
  return Math.floor(position / cellSize);
}

function toKey(column: number, row: number): string {
  return `${column} ${row}`;
}

function contains(box: Box, { x, y }: FlowPoint): boolean {
  return x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
}
