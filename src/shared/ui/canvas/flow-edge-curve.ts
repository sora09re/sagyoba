import type { DiagramPoint } from "../../lib/diagram-core";

/** 3次のベジェ曲線の、始まり・2つの制御点・終わり。 */
export type Curve = readonly [DiagramPoint, DiagramPoint, DiagramPoint, DiagramPoint];

/** 線の道筋（「M 点 C 点, 点, 点 …」）を曲線に分ける。自分への線（S を使う）は分けない。 */
export function toCurves(path: string): readonly Curve[] {
  if (path.includes("S")) return [];
  const numbers = (path.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gu) ?? []).map(Number);
  const points = numbers.flatMap((x, index) => {
    const y = numbers[index + 1];
    return index % 2 === 0 && y !== undefined ? [{ x, y }] : [];
  });
  return points.flatMap((start, index) => {
    const [first, second, end] = points.slice(index + 1, index + 4);
    return index % 3 === 0 && first !== undefined && second !== undefined && end !== undefined
      ? [[start, first, second, end] as const]
      : [];
  });
}

/** 曲線の上の点。ratio は 0 が始まり、1 が終わり。 */
export function toPointOnCurve(curve: Curve, ratio: number): DiagramPoint {
  const rest = 1 - ratio;
  const weights = [rest ** 3, 3 * rest ** 2 * ratio, 3 * rest * ratio ** 2, ratio ** 3];
  const point = { x: 0, y: 0 };
  for (const [index, { x, y }] of curve.entries()) {
    point.x += x * (weights[index] ?? 0);
    point.y += y * (weights[index] ?? 0);
  }
  return point;
}

/** 線の両端で、箱から外へ出ていく向きの角度（度）。自分への線は曲線に分けられないので undefined。 */
export function toEndAngles(
  path: string,
): { readonly source: number; readonly target: number } | undefined {
  const curves = toCurves(path);
  const [first, last] = [curves[0], curves.at(-1)];

  return first === undefined || last === undefined
    ? undefined
    : { source: toAngle(first[0], first[1]), target: toAngle(last[3], last[2]) };
}

function toAngle(from: DiagramPoint, to: DiagramPoint): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}
