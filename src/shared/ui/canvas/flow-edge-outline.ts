import { Position } from "@xyflow/react";
import type { FlowPoint } from "../../lib/geometry";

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

export type FlowEdgeOutlineEnd = FlowEdgeEndpoint & {
  readonly direction: FlowPoint;
};

export type FlowEdgeRoute = {
  readonly labelSide?: Position;
  readonly labelPoint: FlowPoint;
  readonly path: string;
  readonly source: FlowEdgeEndpoint;
  readonly target: FlowEdgeEndpoint;
};

const sideDirections = {
  [Position.Bottom]: { x: 0, y: 1 },
  [Position.Left]: { x: -1, y: 0 },
  [Position.Right]: { x: 1, y: 0 },
  [Position.Top]: { x: 0, y: -1 },
} as const satisfies Record<Position, FlowPoint>;

const maxOffsetRatio = 0.8;

const outlineByShape = new Map<string, FlowEdgeOutline>([
  ["circle", "ellipse"],
  ["decision", "diamond"],
  ["junction", "ellipse"],
]);

export function toFlowEdgeOutline(shape: unknown): FlowEdgeOutline {
  return typeof shape === "string" ? (outlineByShape.get(shape) ?? "rectangle") : "rectangle";
}

export function toBoxCenter(box: FlowEdgeBox): FlowPoint {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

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

function toSideDistance(from: number, delta: number, half: number): number {
  return delta === 0 ? Infinity : (half - Math.sign(delta) * from) / Math.abs(delta);
}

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

export function toFacingPosition(scaledX: number, scaledY: number): Position {
  if (Math.abs(scaledX) >= Math.abs(scaledY)) {
    return scaledX >= 0 ? Position.Right : Position.Left;
  }

  return scaledY >= 0 ? Position.Bottom : Position.Top;
}

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}
