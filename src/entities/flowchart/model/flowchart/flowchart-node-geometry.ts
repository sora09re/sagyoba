import { toC4NodeText, type EdgeDisplayLine } from "./c4-labels";
import type { FlowchartNode, FlowchartPosition, NodeShape } from "../studio-file/types";

export type FlowPoint = {
  readonly x: number;
  readonly y: number;
};

export type FlowSize = {
  readonly height: number;
  readonly width: number;
};

const flowNodeSizes: Partial<Record<NodeShape, FlowSize>> = {
  circle: { height: 72, width: 72 },
  decision: { height: 88, width: 140 },
  fork: { height: 88, width: 42 },
  junction: { height: 42, width: 42 },
  terminal: { height: 42, width: 140 },
};

const defaultFlowNodeSize = { height: 42, width: 140 } as const satisfies FlowSize;
const fixedSizeNodeShapes = new Set<NodeShape>(["fork", "junction"]);
const nodeFontSize = 13;
const nodeLineHeight = nodeFontSize * 1.25;
const nodeInlinePaddingByShape = new Map<NodeShape, number>([
  ["bang", 40],
  ["bolt", 60],
  ["brace", 60],
  ["brace-left", 60],
  ["braces", 60],
  ["collate", 60],
  ["data", 48],
  ["data-left", 48],
  ["decision", 44],
  ["display", 40],
  ["extract", 40],
  ["hexagon", 48],
  ["loop-limit", 40],
  ["manual-file", 40],
  ["manual-input", 48],
  ["manual-operation", 48],
]);

export function toFlowNodeSize(shape: NodeShape, label = ""): FlowSize {
  return withLabelSize(flowNodeSizes[shape] ?? defaultFlowNodeSize, shape, label);
}

/** C4 の要素の幅。名前・種類・説明を折り返して読める幅にそろえる。 */
const c4NodeWidth = 220;
const c4NodeInlinePadding = 28;
const c4NodeLineHeight = 17;
const c4NodeBlockPadding = 24;
/** 円柱や横向きの円柱は、上下や左右の膨らみの分だけ余白を足す。 */
const c4ShapeExtraSize = new Map<NodeShape, FlowSize>([
  ["database", { height: 20, width: 0 }],
  ["stored-data", { height: 0, width: 28 }],
  ["terminal", { height: 4, width: 20 }],
]);

type FlowchartNodeSizeSource = Pick<
  FlowchartNode,
  "description" | "kind" | "label" | "shape" | "technology"
>;

/** ノードの大きさ。C4 の要素は3行（名前／[種類: 技術]／説明）が入る大きさにする。 */
export function toFlowchartNodeSize(node: FlowchartNodeSizeSource): FlowSize {
  const c4Text = toC4NodeText(node);

  if (c4Text === undefined) {
    return toFlowNodeSize(node.shape, node.label);
  }

  const extra = c4ShapeExtraSize.get(node.shape) ?? { height: 0, width: 0 };
  const textWidth = c4NodeWidth - c4NodeInlinePadding;
  const lineCount =
    countWrappedLines(c4Text.name, textWidth, 1) +
    (c4Text.typeLine === "" ? 0 : countWrappedLines(c4Text.typeLine, textWidth, 0.85)) +
    (c4Text.description === "" ? 0 : countWrappedLines(c4Text.description, textWidth, 0.9));

  return {
    height: c4NodeBlockPadding + lineCount * c4NodeLineHeight + extra.height,
    width: c4NodeWidth + extra.width,
  };
}

export function toFlowchartNodeCenter(
  node: FlowchartNodeSizeSource & Pick<FlowchartNode, "position">,
): FlowPoint {
  const size = toFlowchartNodeSize(node);

  return {
    x: node.position.x + size.width / 2,
    y: node.position.y + size.height / 2,
  };
}

export function countWrappedLines(text: string, width: number, fontScale = 1): number {
  return text
    .split("\n")
    .reduce(
      (sum, line) =>
        sum + Math.max(1, Math.ceil((estimateLineWidth(line) * fontScale) / Math.max(1, width))),
      0,
    );
}

export function toFlowNodeCenter(
  position: FlowchartPosition,
  shape: NodeShape = "process",
  label = "",
): FlowPoint {
  const size = toFlowNodeSize(shape, label);

  return {
    x: position.x + size.width / 2,
    y: position.y + size.height / 2,
  };
}

/**
 * 線のラベルの最大の幅。キャンバスの .flow-edge-label の max-width と同じ値にする。
 * これより長い行は、切らずに折り返す。
 */
const flowEdgeLabelMaxWidth = 260;
const edgeLabelInlinePadding = 18;
const edgeLabelBlockPadding = 6;
const edgeLabelLineHeight = 16;
const edgeLabelTechnologyLineHeight = 14;
const edgeLabelTechnologyFontScale = 10 / 12;
/** 本文の 12px の文字は、ノードの文字の見積もりより少し細い。 */
const edgeLabelFontScale = 12 / 13;

export function toFlowEdgeLabelSize(lines: readonly EdgeDisplayLine[]): FlowSize {
  if (lines.length === 0) {
    return { height: 0, width: 0 };
  }

  const textMaxWidth = flowEdgeLabelMaxWidth - edgeLabelInlinePadding;
  const measured = lines.map(({ kind, text }) => {
    const isLabel = kind === "label";
    const width =
      estimateLineWidth(text) * edgeLabelFontScale * (isLabel ? 1 : edgeLabelTechnologyFontScale);

    return {
      height:
        Math.max(1, Math.ceil(width / textMaxWidth)) *
        (isLabel ? edgeLabelLineHeight : edgeLabelTechnologyLineHeight),
      width: Math.min(textMaxWidth, width),
    };
  });

  return {
    height: edgeLabelBlockPadding + measured.reduce((sum, line) => sum + line.height, 0),
    width: Math.ceil(Math.max(...measured.map((line) => line.width)) + edgeLabelInlinePadding),
  };
}

function withLabelSize(size: FlowSize, shape: NodeShape, label: string): FlowSize {
  if (label.trim() === "" || fixedSizeNodeShapes.has(shape)) {
    return size;
  }
  if (shape === "circle") return toCircleSize(size.width, label);

  return {
    height: size.height + (label.split("\n").length - 1) * nodeLineHeight,
    width: Math.max(size.width, estimateLabelWidth(label) + toNodeInlinePadding(shape)),
  };
}

/** 丸の線と文字のあいだの余白。キャンバスの .flow-node-shape-circle の padding と線の太さに合わせる。 */
const circleInlinePadding = 28;
const circleFramePadding = 4;
const circleSizeStep = 4;

/** 折り返した文字の四隅が円の中に収まる、いちばん小さい丸。短い名前では、元の大きさのままにする。 */
function toCircleSize(minimum: number, label: string): FlowSize {
  const longestWord = Math.max(
    0,
    ...label
      .split(/\s+/u)
      .filter((word) => Array.from(word).every((character) => isNarrowCharacter(character)))
      .map((word) => estimateLineWidth(word)),
  );
  const labelWidth = estimateLabelWidth(label);
  let diameter = minimum;

  while (!fitsInCircle(diameter)) diameter += circleSizeStep;

  return { height: diameter, width: diameter };

  function fitsInCircle(size: number): boolean {
    const textWidth = size - circleInlinePadding;
    const textHeight = countWrappedLines(label, textWidth) * nodeLineHeight;

    return (
      longestWord <= textWidth &&
      Math.hypot(Math.min(textWidth, labelWidth), textHeight) <= size - circleFramePadding
    );
  }
}

function estimateLabelWidth(label: string): number {
  return Math.max(...label.split("\n").map((line) => estimateLineWidth(line)));
}

function estimateLineWidth(line: string): number {
  const normalizedLabel = line.replaceAll(/\s+/gu, " ").trim();
  const width = Array.from(normalizedLabel).reduce((sum, character) => {
    if (character === " ") {
      return sum + 4;
    }

    return sum + (isNarrowCharacter(character) ? 7.5 : 13);
  }, 0);

  return Math.ceil(width + 4);
}

function isNarrowCharacter(character: string): boolean {
  const codePoint = character.codePointAt(0) ?? 0;

  return codePoint <= 0xff || (codePoint >= 0xff61 && codePoint <= 0xff9f);
}

function toNodeInlinePadding(shape: NodeShape): number {
  return nodeInlinePaddingByShape.get(shape) ?? 24;
}
