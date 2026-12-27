import type { resolveNodeShape } from "../../../../entities/flowchart";

type ResolvedNodeShape = ReturnType<typeof resolveNodeShape>["id"];

type NodeShapePaths = {
  readonly details?: readonly string[];
  readonly filledDetails?: readonly string[];
  readonly outline: readonly string[];
};

const rect = "M 4 4 H 156 V 76 H 4 Z";
const rounded =
  "M 12 4 H 148 Q 156 4 156 12 V 68 Q 156 76 148 76 H 12 Q 4 76 4 68 V 12 Q 4 4 12 4 Z";
const document = "M 4 4 H 156 V 63 C 128 78 104 78 80 66 C 56 54 32 54 4 69 Z";
const bang =
  "M 16 10 a 18 17 1 0 0 30 -6 a 18 17 1 0 0 30 0 a 18 17 1 0 0 30 0 a 18 17 1 0 0 30 6 a 18 17 1 0 0 18 19 a 14 14 1 0 0 0 14 a 18 17 1 0 0 -18 19 a 18 17 1 0 0 -30 9 a 18 17 1 0 0 -30 0 a 18 17 1 0 0 -30 0 a 18 17 1 0 0 -30 -9 a 18 17 1 0 0 -12 -19 a 14 14 1 0 0 0 -14 a 18 17 1 0 0 12 -19 Z";
const circle =
  "M 80 4 C 122 4 156 20 156 40 C 156 60 122 76 80 76 C 38 76 4 60 4 40 C 4 20 38 4 80 4 Z";

type CylinderShape = "database" | "disk-storage";

const nodeShapePathsByShape: Record<Exclude<ResolvedNodeShape, CylinderShape>, NodeShapePaths> = {
  asymmetric: {
    outline: ["M 18 4 H 140 C 154 18 154 62 140 76 H 18 C 34 52 34 28 18 4 Z"],
  },
  bang: {
    outline: [bang],
  },
  bolt: { outline: ["M 90 4 H 150 L 106 34 H 148 L 66 76 H 10 L 54 46 H 12 Z"] },
  brace: {
    details: ["M 36 6 C 14 6 26 34 8 40 C 26 46 14 74 36 74"],
    outline: ["M 52 4 H 154 V 76 H 52"],
  },
  "brace-left": {
    details: ["M 124 6 C 146 6 134 34 152 40 C 134 46 146 74 124 74"],
    outline: ["M 6 4 H 108 V 76 H 6"],
  },
  braces: {
    details: [
      "M 28 6 C 8 6 20 34 4 40 C 20 46 8 74 28 74",
      "M 132 6 C 152 6 140 34 156 40 C 140 46 152 74 132 74",
    ],
    outline: ["M 34 4 H 126 V 76 H 34 Z"],
  },
  card: { outline: ["M 28 4 H 156 V 76 H 4 V 28 Z"] },
  circle: { outline: [circle] },
  collate: { outline: ["M 6 4 H 154 L 96 40 L 154 76 H 6 L 64 40 Z"] },
  data: { outline: ["M 26 4 H 156 L 134 76 H 4 Z"] },
  "data-left": { outline: ["M 4 4 H 134 L 156 76 H 26 Z"] },
  delay: {
    outline: ["M 4 4 H 104 C 134 4 156 20 156 40 C 156 60 134 76 104 76 H 4 Z"],
  },
  decision: { outline: ["M 80 4 L 156 40 L 80 76 L 4 40 Z"] },
  display: {
    outline: ["M 24 4 H 132 C 154 14 154 66 132 76 H 24 C 4 76 4 4 24 4 Z"],
  },
  "divided-process": {
    details: ["M 4 40 H 156"],
    outline: [rect],
  },
  document: { outline: [document] },
  documents: {
    details: ["M 4 14 H 146 V 69 C 118 78 96 78 74 68 C 52 58 30 58 4 72 Z"],
    outline: ["M 14 4 H 156 V 59 C 128 74 104 74 80 62 C 56 50 32 50 14 62 Z"],
  },
  event: { outline: [rounded] },
  extract: { outline: ["M 80 4 L 156 76 H 4 Z"] },
  flag: {
    outline: [
      "M 8 12 C 36 -4 68 28 98 12 C 122 0 142 2 152 12 V 68 C 124 84 92 52 62 68 C 38 80 18 78 8 68 Z",
    ],
  },
  fork: {
    filledDetails: ["M 64 4 H 96 V 76 H 64 Z"],
    outline: [],
  },
  hexagon: { outline: ["M 32 4 H 128 L 156 40 L 128 76 H 32 L 4 40 Z"] },
  "internal-storage": {
    details: ["M 32 4 V 76", "M 4 24 H 156"],
    outline: [rect],
  },
  junction: { outline: [circle] },
  "lined-document": {
    details: ["M 36 31 H 124", "M 36 43 H 124"],
    outline: [document],
  },
  "lined-process": {
    details: ["M 4 20 H 156", "M 4 60 H 156"],
    outline: [rect],
  },
  "loop-limit": { outline: ["M 4 4 H 128 L 156 40 L 128 76 H 4 Z"] },
  "manual-file": { outline: ["M 4 4 H 156 L 80 76 Z"] },
  "manual-input": { outline: ["M 28 4 H 156 V 76 H 4 Z"] },
  "manual-operation": { outline: ["M 28 4 H 132 L 156 76 H 4 Z"] },
  "multi-process": {
    details: ["M 16 4 H 156 V 64", "M 10 10 H 150 V 70"],
    outline: ["M 4 16 H 144 V 76 H 4 Z"],
  },
  process: { outline: [rect] },
  "stored-data": {
    details: ["M 24 4 C 40 18 40 62 24 76", "M 136 4 C 120 18 120 62 136 76"],
    outline: ["M 24 4 H 136 C 152 4 152 76 136 76 H 24 C 8 76 8 4 24 4 Z"],
  },
  subprocess: {
    details: ["M 20 4 V 76", "M 140 4 V 76"],
    outline: [rect],
  },
  terminal: {
    outline: [
      "M 40 4 H 120 C 142 4 156 18 156 40 C 156 62 142 76 120 76 H 40 C 18 76 4 62 4 40 C 4 18 18 4 40 4 Z",
    ],
  },
};

const singleLineCylinderHeight = 56;

function toCylinderPaths(shape: CylinderShape, nodeHeight: number): NodeShapePaths {
  const lidScale = Math.min(1, singleLineCylinderHeight / nodeHeight);
  const top = (y: number) => String(y * lidScale);
  const bottom = (y: number) => String(80 - (80 - y) * lidScale);
  const lidFront = `M 12 ${top(16)} C 12 ${top(28)} 148 ${top(28)} 148 ${top(16)}`;
  const baseFront = `M 12 ${bottom(61)} C 12 ${bottom(73)} 148 ${bottom(73)} 148 ${bottom(61)}`;

  return {
    details: shape === "disk-storage" ? [lidFront, baseFront] : [lidFront],
    outline: [
      `M 12 ${top(16)} C 12 ${top(4)} 148 ${top(4)} 148 ${top(16)} V ${bottom(64)} C 148 ${bottom(76)} 12 ${bottom(76)} 12 ${bottom(64)} Z`,
      `${lidFront} C 148 ${top(4)} 12 ${top(4)} 12 ${top(16)} Z`,
    ],
  };
}

function toShapePaths(shape: ResolvedNodeShape, nodeHeight: number): NodeShapePaths {
  return shape === "database" || shape === "disk-storage"
    ? toCylinderPaths(shape, nodeHeight)
    : nodeShapePathsByShape[shape];
}

export function NodeShapeFrame({
  nodeHeight = singleLineCylinderHeight,
  shape,
}: {
  readonly nodeHeight?: number | undefined;
  readonly shape: ResolvedNodeShape;
}) {
  const shapePaths = toShapePaths(shape, nodeHeight);

  return (
    <svg
      aria-hidden="true"
      className="flow-node-frame"
      focusable="false"
      preserveAspectRatio="none"
      viewBox="0 0 160 80"
    >
      {shapePaths.outline.map((path) => (
        <path className="flow-node-frame-outline" d={path} key={`outline:${path}`} />
      ))}
      {(shapePaths.filledDetails ?? []).map((path) => (
        <path className="flow-node-frame-filled-detail" d={path} key={`filled:${path}`} />
      ))}
      {(shapePaths.details ?? []).map((path) => (
        <path className="flow-node-frame-detail" d={path} key={`detail:${path}`} />
      ))}
    </svg>
  );
}
