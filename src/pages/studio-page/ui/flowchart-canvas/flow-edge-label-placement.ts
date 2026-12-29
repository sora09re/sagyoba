import { Position } from "@xyflow/react";
import { toFlowEdgeLabelSize, type EdgeDisplayLine } from "../../../../entities/flowchart";
import type { FlowCanvasEdge, FlowCanvasElement } from "./flow-canvas-types";
import {
  toPointOnCurve,
  toCurves,
  type FlowEdgeBox,
  type FlowEdgeRoute,
} from "../../../../shared/ui/canvas";
import { toCanvasEdges } from "./flow-edge-converters";
import { toBentRoute } from "./flow-edge-bend";
import { toFlowEdgeOutline } from "../canvas-common/flow-edge-outline";
import { toFloatingEdgeRoute } from "../canvas-common/flow-edge-routing";
import type { FlowPoint } from "./flow-node-geometry";
import { createLinePointGrid } from "./line-point-grid";

type Box = FlowPoint & { readonly height: number; readonly width: number };
type LabelRoute = Pick<FlowEdgeRoute, "labelPoint" | "labelSide" | "path">;
type Line = LabelRoute & {
  readonly id: string;
  readonly labelLines: readonly EdgeDisplayLine[];
};
/** 名前を置く所の候補。lineCost は、そこを通るほかの線の点の数で、ほかの名前を動かしても変わらない。 */
type Place = { readonly box: Box; readonly lineCost: number; readonly point: FlowPoint };

/** 名前どうしと、名前と箱のあいだに空けるすき間。 */
const labelGap = 4;
/** 名前を置く所の候補。線の真ん中から、両端へ少しずつずらす（0 が始まり、1 が終わり）。 */
const placesOnLine = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];
const placementRounds = 3;
/** ほかの線が名前の下を通るかを調べる点。 */
const samplesOnLine = Array.from({ length: 33 }, (_, index) => index / 32);

/**
 * 線の名前が、ほかの名前・箱・線に重なるときは、線の上をずらした所に置く。
 */
export function toPlacedCanvasEdges(
  input: Parameters<typeof toCanvasEdges>[0],
  nodes: readonly FlowCanvasElement[],
): FlowCanvasEdge[] {
  const edges = toCanvasEdges(input);
  const boxes = toBoxes(nodes, "flow-node");
  // グループの枠は線の端になるだけで、線も名前も枠の中を通ってよい。
  const endBoxes = new Map([...boxes, ...toBoxes(nodes, "flow-group-anchor")]);
  const lines = edges.flatMap((edge) => toLine(edge, endBoxes, boxes) ?? []);
  const points = toMovedLabelPoints(lines, [...boxes.values()]);
  return edges.map((edge) => withLabelPoint(edge, points.get(edge.id)));
}

function withLabelPoint(edge: FlowCanvasEdge, labelPoint: FlowPoint | undefined): FlowCanvasEdge {
  return labelPoint === undefined || edge.data === undefined
    ? edge
    : { ...edge, data: { ...edge.data, labelPoint } };
}

/** 真ん中から動かす名前だけの、新しい位置。 */
function toMovedLabelPoints(
  lines: readonly Line[],
  nodeBoxes: readonly Box[],
): ReadonlyMap<string, FlowPoint> {
  const moved = new Map<string, FlowPoint>();
  // ノードをよけた線の名前は、よけた側に置いたままにする。
  const movable = lines.filter(
    (line) => hasLabel(line) && line.labelSide === undefined && toCurves(line.path).length === 1,
  );
  const movableIds = new Set(movable.map(({ id }) => id));
  const allLines = lines.map(({ id, path }) => ({
    id,
    points: toCurves(path).flatMap((curve) =>
      samplesOnLine.map((ratio) => toPointOnCurve(curve, ratio)),
    ),
  }));
  // 動かせない名前は、はじめから置いておく。
  const fixedBoxes = [
    ...nodeBoxes,
    ...lines
      .filter((line) => hasLabel(line) && !movableIds.has(line.id))
      .map((line) => toLabelBox(line.labelLines, line)),
  ];
  const countPoints = createLinePointGrid(allLines);
  const pointCount = allLines.reduce((sum, { points }) => sum + points.length, 0);
  const ownPointCounts = new Map(allLines.map(({ id, points }) => [id, points.length]));
  const labels = movable.map(({ id, labelLines, path }) => ({
    id,
    /** ほかの線の点の数。箱への重なりを、線への重なりより必ず重く見るために掛ける。 */
    otherPointCount: pointCount - (ownPointCounts.get(id) ?? 0),
    places: toCurves(path).flatMap((curve) =>
      placesOnLine.map((ratio): Place => {
        const point = toPointOnCurve(curve, ratio);
        const box = toLabelBox(labelLines, { labelPoint: point });
        return { box, lineCost: countPoints(box, id), point };
      }),
    ),
  }));
  const labelBoxes = new Map(
    movable.map((line) => [line.id, toLabelBox(line.labelLines, { labelPoint: line.labelPoint })]),
  );
  // 先に決めた名前のせいで後の名前の行き場がなくならないよう、今の位置を見て選び直す。
  for (let round = 0; round < placementRounds; round += 1) {
    for (const { id, otherPointCount, places } of labels) {
      labelBoxes.delete(id);
      const boxes = [...fixedBoxes, ...labelBoxes.values()];
      const best = findClearestPlace(places, boxes, otherPointCount);
      if (best === undefined) continue;
      labelBoxes.set(id, best.box);
      if (best === places[0]) moved.delete(id);
      else moved.set(id, best.point);
    }
  }
  return moved;
}

/** 箱とほかの名前にかからない所のうち、ほかの線にもかからない所。同じなら真ん中に近い所。 */
function findClearestPlace(
  places: readonly Place[],
  boxes: readonly Box[],
  otherPointCount: number,
): Place | undefined {
  const costs = places.map(({ box, lineCost }) => {
    const overlap = boxes.reduce((sum, other) => sum + toOverlap(box, other), 0);
    return overlap * otherPointCount + lineCost;
  });
  return places[costs.indexOf(Math.min(...costs))];
}

function hasLabel({ labelLines }: Line): boolean {
  return labelLines.some(({ text }) => text.trim() !== "");
}

function toLine(
  { data, id, source, target }: FlowCanvasEdge,
  endBoxes: ReadonlyMap<string, FlowEdgeBox>,
  boxes: ReadonlyMap<string, FlowEdgeBox>,
): Line | undefined {
  const from = endBoxes.get(source);
  const to = endBoxes.get(target);
  if (from === undefined || to === undefined || data === undefined) return undefined;
  const others = [...boxes].flatMap(([nodeId, box]) =>
    nodeId === source || nodeId === target ? [] : [box],
  );
  const bentRoute = data.bend === undefined ? undefined : toBentRoute(from, to, data.bend);
  const { labelPoint, labelSide, path } =
    bentRoute ?? toFloatingEdgeRoute(from, to, data.parallelOffset, others);
  return { id, labelLines: data.displayLines, labelPoint, labelSide, path };
}

function toBoxes(
  nodes: readonly FlowCanvasElement[],
  boxType: FlowCanvasElement["type"],
): ReadonlyMap<string, FlowEdgeBox> {
  return new Map(
    nodes.flatMap(({ data, id, measured, position, type }) => {
      const { height, width } = measured ?? {};
      if (type !== boxType || height === undefined || width === undefined) return [];
      return [[id, { height, outline: toFlowEdgeOutline(data.shape), width, ...position }]];
    }),
  );
}

const sideDirections = {
  [Position.Bottom]: { x: 0, y: 1 },
  [Position.Left]: { x: -1, y: 0 },
  [Position.Right]: { x: 1, y: 0 },
  [Position.Top]: { x: 0, y: -1 },
} as const satisfies Record<Position, FlowPoint>;

function toLabelBox(
  labelLines: readonly EdgeDisplayLine[],
  { labelPoint, labelSide }: Pick<LabelRoute, "labelPoint" | "labelSide">,
): Box {
  const { height, width } = toFlowEdgeLabelSize(labelLines);
  const side = labelSide === undefined ? { x: 0, y: 0 } : sideDirections[labelSide];
  return {
    height,
    width,
    x: labelPoint.x - width / 2 + side.x * (width / 2 + labelGap),
    y: labelPoint.y - height / 2 + side.y * (height / 2 + labelGap),
  };
}

/** すき間も含めて重なる広さ。 */
function toOverlap(left: Box, right: Box): number {
  const width =
    Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x) + labelGap;
  const height =
    Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y) + labelGap;
  return Math.max(0, width) * Math.max(0, height);
}
