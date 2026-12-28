import type { ClassDiagramRelation } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";

type ClassRelationMarker = "arrow" | "diamond" | "triangle";

export type ClassRelationPresentation = {
  readonly dashed: boolean;
  readonly marker: ClassRelationMarker;
  readonly markerPosition: "from" | "to";
};

export function resolveClassRelationPresentation(
  type: ClassDiagramRelation["type"],
): ClassRelationPresentation {
  if (type === "dependency") {
    return { dashed: true, marker: "arrow", markerPosition: "to" };
  }

  if (type === "extension") {
    return { dashed: false, marker: "triangle", markerPosition: "from" };
  }

  if (type === "implementation") {
    return { dashed: true, marker: "triangle", markerPosition: "from" };
  }

  if (type === "aggregation" || type === "composition") {
    return { dashed: false, marker: "diamond", markerPosition: "from" };
  }

  return { dashed: false, marker: "arrow", markerPosition: "to" };
}

export function toClassRelationMarkerPath(
  type: ClassDiagramRelation["type"],
  from: TextDiagramPosition,
  to: TextDiagramPosition,
): string {
  const presentation = resolveClassRelationPresentation(type);
  const endpoint = presentation.markerPosition === "from" ? from : to;
  const other = presentation.markerPosition === "from" ? to : from;
  const direction = toUnitVector(endpoint, other);
  const perpendicular = { x: -direction.y, y: direction.x };

  if (presentation.marker === "diamond") {
    return toClosedPath([
      endpoint,
      offsetPoint(endpoint, direction, 10, perpendicular, 7),
      offsetPoint(endpoint, direction, 20, perpendicular, 0),
      offsetPoint(endpoint, direction, 10, perpendicular, -7),
    ]);
  }

  const markerDepth = presentation.marker === "triangle" ? 14 : 12;
  const markerWidth = presentation.marker === "triangle" ? 8 : 6;
  const upper = offsetPoint(endpoint, direction, markerDepth, perpendicular, markerWidth);
  const lower = offsetPoint(endpoint, direction, markerDepth, perpendicular, -markerWidth);

  return presentation.marker === "triangle"
    ? toClosedPath([endpoint, upper, lower])
    : `M ${toPoint(endpoint)} L ${toPoint(upper)} M ${toPoint(endpoint)} L ${toPoint(lower)}`;
}

function toUnitVector(from: TextDiagramPosition, to: TextDiagramPosition): TextDiagramPosition {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const length = Math.max(1, Math.hypot(deltaX, deltaY));

  return { x: deltaX / length, y: deltaY / length };
}

function offsetPoint(
  point: TextDiagramPosition,
  direction: TextDiagramPosition,
  depth: number,
  perpendicular: TextDiagramPosition,
  width: number,
): TextDiagramPosition {
  return {
    x: point.x + direction.x * depth + perpendicular.x * width,
    y: point.y + direction.y * depth + perpendicular.y * width,
  };
}

function toClosedPath(points: readonly TextDiagramPosition[]): string {
  const [first, ...rest] = points;

  if (first === undefined) {
    return "";
  }

  return `M ${toPoint(first)} ${rest.map((point) => `L ${toPoint(point)}`).join(" ")} Z`;
}

function toPoint(point: TextDiagramPosition): string {
  return `${toRoundedNumber(point.x)} ${toRoundedNumber(point.y)}`;
}

function toRoundedNumber(value: number): number {
  return Math.round(value * 100) / 100;
}

type ClassMarkerKind = "arrow" | "diamond" | "diamond-filled" | "triangle";

/** 関係の種類から、線の始点・終点に付ける印を決める。 */
export function toClassRelationMarkerUrls(
  type: ClassDiagramRelation["type"],
  idPrefix: string,
): { readonly markerEnd?: string; readonly markerStart?: string } {
  const presentation = resolveClassRelationPresentation(type);
  const kind = toMarkerKind(type, presentation.marker);
  const url = `url(#${toClassRelationMarkerId(idPrefix, kind)})`;
  return presentation.markerPosition === "from" ? { markerStart: url } : { markerEnd: url };
}

function toMarkerKind(
  type: ClassDiagramRelation["type"],
  marker: ReturnType<typeof resolveClassRelationPresentation>["marker"],
): ClassMarkerKind {
  if (marker !== "diamond") return marker;
  return type === "composition" ? "diamond-filled" : "diamond";
}

export function toClassRelationMarkerId(idPrefix: string, kind: ClassMarkerKind): string {
  return `${idPrefix}-${kind}`;
}
