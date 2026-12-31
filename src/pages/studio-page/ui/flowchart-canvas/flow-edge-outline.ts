import { Position } from "@xyflow/react";
import { normalizeNodeShape, type NodeShape, type FlowPoint } from "../../../../entities/flowchart";

/**
 * 線の端をつなぐ図形の外形。ノードの形に近い外形の上に端を置き、図形と線のすき間を小さくする。
 * グループ（境界）は四角として扱う。
 */
export type FlowEdgeOutline = "diamond" | "ellipse" | "rectangle";

export type FlowEdgeBox = {
  readonly height: number;
  readonly outline: FlowEdgeOutline;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

export type FlowEdgeEndpoint = FlowPoint & {
  readonly position: Position;
};

/** 外形の上の端と、そこから線が外へ出ていく向き（長さ 1）。 */
export type FlowEdgeOutlineEnd = FlowEdgeEndpoint & {
  readonly direction: FlowPoint;
};

export type FlowEdgeRoute = {
  /**
   * ラベルを線のどちら側に置くか。よけた線では、ラベルがよけたノードに重ならないよう外側に置く。
   * undefined のときは、ラベルの中心を線の上に置く。
   */
  readonly labelSide?: Position;
  readonly labelPoint: FlowPoint;
  readonly path: string;
  readonly source: FlowEdgeEndpoint;
  readonly target: FlowEdgeEndpoint;
};

/** 外形の辺から外へ向かう向き。 */
const sideDirections = {
  [Position.Bottom]: { x: 0, y: 1 },
  [Position.Left]: { x: -1, y: 0 },
  [Position.Right]: { x: 1, y: 0 },
  [Position.Top]: { x: 0, y: -1 },
} as const satisfies Record<Position, FlowPoint>;

/** ずらした線がノードの角から外れないように、ずらす幅をノードの半分の大きさのこの割合までにする。 */
const maxOffsetRatio = 0.8;

const outlineByShape = new Map<NodeShape, FlowEdgeOutline>([
  ["circle", "ellipse"],
  ["decision", "diamond"],
  ["junction", "ellipse"],
]);

export function toFlowEdgeOutline(shape: unknown): FlowEdgeOutline {
  if (typeof shape !== "string") {
    return "rectangle";
  }

  return outlineByShape.get(normalizeNodeShape(shape)) ?? "rectangle";
}

export function toBoxCenter(box: FlowEdgeBox): FlowPoint {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * 箱の中心から相手の中心へ向かう線が、箱の外形と交わる点。
 * `normal` と `offset` で、線を中心から垂直にずらしてから交わる点を求める。
 */
export function toOutlinePoint(
  box: FlowEdgeBox,
  otherCenter: FlowPoint,
  normal: FlowPoint,
  offset: number,
): FlowEdgeOutlineEnd {
  const center = toBoxCenter(box);
  const halfWidth = box.width / 2;
  const halfHeight = box.height / 2;
  const limitedOffset = clamp(offset, Math.min(halfWidth, halfHeight) * maxOffsetRatio);
  const start = { x: center.x + normal.x * limitedOffset, y: center.y + normal.y * limitedOffset };
  const deltaX = otherCenter.x - center.x;
  const deltaY = otherCenter.y - center.y;

  if (deltaX === 0 && deltaY === 0) {
    return {
      direction: sideDirections[Position.Right],
      position: Position.Right,
      x: box.x + box.width,
      y: center.y,
    };
  }

  const distance =
    box.outline === "rectangle"
      ? Math.min(
          toSideDistance(start.x - center.x, deltaX, halfWidth),
          toSideDistance(start.y - center.y, deltaY, halfHeight),
        )
      : toOutlineDistance(box.outline, deltaX, deltaY, halfWidth, halfHeight);
  const point = { x: start.x + deltaX * distance, y: start.y + deltaY * distance };

  const scaled = { x: deltaX / halfWidth, y: deltaY / halfHeight };
  const position = toFacingPosition(scaled.x, scaled.y);

  return {
    ...point,
    direction: toLeavingDirection({ x: deltaX, y: deltaY }, scaled, position),
    position,
  };
}

/**
 * 線が外形から出ていく向き。辺の真ん中では辺に垂直にし、角に近づくほど相手への向きに寄せる。
 * 角では相手への向きそのものになるので、ノードを動かして出る辺が変わっても、向きが急に変わらない。
 */
function toLeavingDirection(delta: FlowPoint, scaled: FlowPoint, position: Position): FlowPoint {
  const length = Math.hypot(delta.x, delta.y);
  const [near, far] = [Math.abs(scaled.x), Math.abs(scaled.y)].toSorted((a, b) => a - b);
  const towardOther = (near ?? 0) / (far ?? 1);
  const side = sideDirections[position];
  const x = side.x * (1 - towardOther) + (delta.x / length) * towardOther;
  const y = side.y * (1 - towardOther) + (delta.y / length) * towardOther;
  const blendedLength = Math.hypot(x, y);

  return { x: x / blendedLength, y: y / blendedLength };
}

/** 中心から `from` だけずれた点を、`delta` の何倍動かすと四角の辺に届くか。 */
function toSideDistance(from: number, delta: number, half: number): number {
  return delta === 0 ? Infinity : (half - Math.sign(delta) * from) / Math.abs(delta);
}

/** 中心から相手の中心へ向かう線を何倍まで伸ばすと外形に届くか。 */
function toOutlineDistance(
  outline: FlowEdgeOutline,
  deltaX: number,
  deltaY: number,
  halfWidth: number,
  halfHeight: number,
): number {
  const scaledX = Math.abs(deltaX) / halfWidth;
  const scaledY = Math.abs(deltaY) / halfHeight;

  if (outline === "diamond") {
    return 1 / (scaledX + scaledY);
  }

  if (outline === "ellipse") {
    return 1 / Math.hypot(scaledX, scaledY);
  }

  return 1 / Math.max(scaledX, scaledY);
}

/** 線が出ていく辺。曲線を外形から垂直に出すために使う。 */
export function toFacingPosition(scaledX: number, scaledY: number): Position {
  if (Math.abs(scaledX) >= Math.abs(scaledY)) {
    return scaledX >= 0 ? Position.Right : Position.Left;
  }

  return scaledY >= 0 ? Position.Bottom : Position.Top;
}

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}
