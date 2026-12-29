import type { FlowchartEdgeBend } from "../../../../entities/flowchart";
import {
  toPointOnCurve,
  type Curve,
  toBoxCenter,
  toFacingPosition,
  toOutlinePoint,
  type FlowEdgeBox,
  type FlowEdgeRoute,
} from "../../../../shared/ui/canvas";
import type { FlowPoint } from "./flow-node-geometry";

/** 両端から、線を引っ張る点までのどこに制御点を置くか。自動の弧と同じ丸みにする。 */
const roundness = 0.62;
/** 曲線の真ん中の点は、両端と引っ張る点をこの割合で足した所にある。 */
const pullWeight = 0.75 * roundness;
const endWeight = (1 - pullWeight) / 2;
/** まっすぐに近いときは、ぴったりまっすぐにする幅。 */
const straightSnap = 6;
const noOffset = { x: 0, y: 0 };

/** 両端の箱の中心を結ぶ線。中心が重なっていて向きが決まらないときは undefined。 */
function toAxis(source: FlowEdgeBox, target: FlowEdgeBox) {
  const from = toBoxCenter(source);
  const to = toBoxCenter(target);
  const [x, y] = [to.x - from.x, to.y - from.y];
  const squaredLength = x ** 2 + y ** 2;

  return squaredLength < 1 ? undefined : { from, squaredLength, x, y };
}

/** 線の真ん中が point を通る曲げ方。 */
export function toEdgeBend(
  source: FlowEdgeBox,
  target: FlowEdgeBox,
  point: FlowPoint,
): FlowchartEdgeBend | undefined {
  const axis = toAxis(source, target);
  if (axis === undefined) return undefined;
  const [x, y] = [point.x - axis.from.x, point.y - axis.from.y];
  const across = (y * axis.x - x * axis.y) / axis.squaredLength;
  const isStraight = Math.abs(across) * Math.sqrt(axis.squaredLength) < straightSnap;

  return {
    across: isStraight ? 0 : toRounded(across),
    along: toRounded((x * axis.x + y * axis.y) / axis.squaredLength),
  };
}

/** 手で曲げた線。真ん中がつまみの位置を通る1本の弧にする。ほかのノードはよけない。 */
export function toBentRoute(
  source: FlowEdgeBox,
  target: FlowEdgeBox,
  { across, along }: FlowchartEdgeBend,
): FlowEdgeRoute | undefined {
  const axis = toAxis(source, target);
  if (axis === undefined) return undefined;
  const middle = {
    x: axis.from.x + axis.x * along - axis.y * across,
    y: axis.from.y + axis.y * along + axis.x * across,
  };
  const start = toOutlinePoint(source, middle, noOffset, 0);
  const end = toOutlinePoint(target, middle, noOffset, 0);
  const pull = {
    x: (middle.x - (start.x + end.x) * endWeight) / pullWeight,
    y: (middle.y - (start.y + end.y) * endWeight) / pullWeight,
  };
  const curve: Curve = [start, toward(start, pull), toward(end, pull), end];
  const [first, second, third, last] = curve.map(({ x, y }) => `${x} ${y}`);

  return {
    labelPoint: toPointOnCurve(curve, 0.5),
    path: `M ${first} C ${second}, ${third}, ${last}`,
    source: start,
    target: end,
  };
}

/** 選んだ線の名前の欄を、つまみのどちら側に置くか。ふくらんだ側に置き、まっすぐなら線の横に置く。 */
export function toEditorSide({ labelPoint, labelSide, source, target }: FlowEdgeRoute) {
  if (labelSide !== undefined) return labelSide;
  const [x, y] = [
    labelPoint.x - (source.x + target.x) / 2,
    labelPoint.y - (source.y + target.y) / 2,
  ];

  return Math.hypot(x, y) < 1
    ? toFacingPosition(Math.abs(target.y - source.y), -Math.abs(target.x - source.x))
    : toFacingPosition(x, y);
}

function toward(from: FlowPoint, to: FlowPoint): FlowPoint {
  return { x: from.x + (to.x - from.x) * roundness, y: from.y + (to.y - from.y) * roundness };
}

function toRounded(value: number): number {
  // 「-0」を書かないように、0 を足す。
  return Math.round(value * 1000) / 1000 + 0;
}
