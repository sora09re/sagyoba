import { toTextWidth } from "./class-diagram-text-width";
import type { FlowPoint, FlowSize } from "./flowchart-node-geometry";
import { toMindmapArrangement } from "./mindmap-arrangement";
import type { MindmapModel, MindmapTopic, MindmapTopicShape } from "./types";

type BranchSide = "left" | "right";

type MindmapBranch = {
  readonly index: number;
  readonly parentId: string;
  readonly side: BranchSide;
};

export type MindmapTopicLayout = {
  readonly branch: MindmapBranch | undefined;
  readonly depth: number;
  readonly position: FlowPoint;
  readonly size: FlowSize;
  readonly textWidth: number;
  readonly topic: MindmapTopic;
};

export function layoutMindmap(model: MindmapModel): readonly MindmapTopicLayout[] {
  const { root } = model;
  if (root === undefined) return [];
  const { children, size, textWidth } = measureTopic(root, 0);
  const splitIndex =
    toMindmapArrangement(model) === "right" ? children.length : toSplitIndex(children);
  const placeSide = (side: BranchSide) => {
    const branches = children.flatMap((topic, index) =>
      (side === "right") === index < splitIndex ? [{ index, topic }] : [],
    );
    const tops = stackTopics(
      branches.map(({ topic }) => topic),
      { center: 0, depth: 1 },
    );
    return branches.flatMap(({ index, topic }, order) =>
      placeTopic(topic, {
        branch: { index, parentId: root.id, side },
        depth: 1,
        parentEdge: (toDirection(side) * size.width) / 2,
        top: tops[order],
      }),
    );
  };
  return [
    {
      branch: undefined,
      depth: 0,
      position: { x: -size.width / 2, y: -size.height / 2 },
      size,
      textWidth,
      topic: root,
    },
    ...placeSide("right"),
    ...placeSide("left"),
  ];
}

const levelGap = 72;

type Level = {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly siblingGap: number;
};

const rootLevel: Level = { fontSize: 22, lineHeight: 30, siblingGap: 0 };
const branchLevel: Level = { fontSize: 16, lineHeight: 24, siblingGap: 24 };
const topicLevel: Level = { fontSize: 14, lineHeight: 20, siblingGap: 10 };

function toLevel(depth: number): Level {
  return [rootLevel, branchLevel][depth] ?? topicLevel;
}

type MeasuredTopic = {
  readonly children: readonly MeasuredTopic[];
  readonly height: number;
  readonly size: FlowSize;
  readonly textWidth: number;
  readonly topic: MindmapTopic;
};

function measureTopic(topic: MindmapTopic, depth: number): MeasuredTopic {
  const children = topic.children.map((child) => measureTopic(child, depth + 1));
  const text = toTextSize(topic.label, toLevel(depth));
  const size = toTopicSize(topic.shape, text, depth);
  return {
    children,
    height: Math.max(size.height, toStackHeight(children, depth + 1)),
    size,
    textWidth: text.width,
    topic,
  };
}

function toStackHeight(topics: readonly MeasuredTopic[], depth: number): number {
  return (
    topics.reduce((sum, { height }) => sum + height, 0) +
    Math.max(0, topics.length - 1) * toLevel(depth).siblingGap
  );
}

function toSplitIndex(branches: readonly MeasuredTopic[]): number {
  const differences = Array.from({ length: branches.length + 1 }, (_, index) =>
    Math.abs(toStackHeight(branches.slice(0, index), 1) - toStackHeight(branches.slice(index), 1)),
  );
  return differences.lastIndexOf(Math.min(...differences));
}

function stackTopics(
  topics: readonly MeasuredTopic[],
  { center, depth }: { readonly center: number; readonly depth: number },
): readonly number[] {
  let top = center - toStackHeight(topics, depth) / 2;
  return topics.map(({ height }) => {
    const current = top;
    top += height + toLevel(depth).siblingGap;
    return current;
  });
}

function toDirection(side: BranchSide): -1 | 1 {
  return side === "right" ? 1 : -1;
}

type TopicPlace = {
  readonly branch: MindmapBranch;
  readonly depth: number;
  readonly parentEdge: number;
  readonly top: number;
};

function placeTopic(
  { children, height, size, textWidth, topic }: MeasuredTopic,
  { branch, depth, parentEdge, top }: TopicPlace,
): readonly MindmapTopicLayout[] {
  const center = top + height / 2;
  const direction = toDirection(branch.side);
  const innerEdge = parentEdge + direction * levelGap;
  const outerEdge = innerEdge + direction * size.width;
  const tops = stackTopics(children, { center, depth: depth + 1 });
  return [
    {
      branch,
      depth,
      position: { x: Math.min(innerEdge, outerEdge), y: center - size.height / 2 },
      size,
      textWidth,
      topic,
    },
    ...children.flatMap((child, index) =>
      placeTopic(child, {
        branch: { ...branch, parentId: topic.id },
        depth: depth + 1,
        parentEdge: outerEdge,
        top: tops[index],
      }),
    ),
  ];
}

const estimatedFontSize = 13;

const maxTextWidth = 224;
const minTextWidth = 14;

const shapeMargins = {
  bang: { blockPadding: 24, blockScale: 1.5, inlinePadding: 36, inlineScale: 1.3 },
  cloud: { blockPadding: 24, blockScale: 1.5, inlinePadding: 36, inlineScale: 1.4 },
  default: { blockPadding: 12, blockScale: 1, inlinePadding: 20, inlineScale: 1 },
  hexagon: { blockPadding: 20, blockScale: 1, inlinePadding: 28, inlineScale: 1.5 },
  rounded: { blockPadding: 20, blockScale: 1, inlinePadding: 40, inlineScale: 1 },
  square: { blockPadding: 20, blockScale: 1, inlinePadding: 36, inlineScale: 1 },
} as const satisfies Record<
  Exclude<MindmapTopicShape, "circle">,
  {
    readonly blockPadding: number;
    readonly blockScale: number;
    readonly inlinePadding: number;
    readonly inlineScale: number;
  }
>;
const circlePadding = 20;

function toTopicSize(shape: MindmapTopicShape, text: FlowSize, depth: number): FlowSize {
  const paddingScale = toLevel(depth).fontSize / topicLevel.fontSize;
  if (shape === "circle") {
    const diameter = Math.ceil(Math.hypot(text.width, text.height) + circlePadding * paddingScale);
    return { height: diameter, width: diameter };
  }
  const { blockPadding, blockScale, inlinePadding, inlineScale } =
    shapeMargins[shape === "default" && depth === 0 ? "square" : shape];
  return {
    height: Math.ceil(text.height * blockScale + blockPadding * paddingScale),
    width: Math.ceil(text.width * inlineScale + inlinePadding * paddingScale),
  };
}

function toTextSize(label: string, { fontSize, lineHeight }: Level): FlowSize {
  const lineWidths = label.split("\n").flatMap((line) => wrapLine(line));
  return {
    height: lineWidths.length * lineHeight,
    width: Math.ceil((Math.max(minTextWidth, ...lineWidths) * fontSize) / estimatedFontSize),
  };
}

const wordPattern = /[\u0021-\u00FF]+|\s|[^\u0021-\u00FF\s]/gu;

function wrapLine(line: string): readonly number[] {
  const lineWidths = [0];
  for (const [word] of line.matchAll(wordPattern)) {
    const width = toLabelWidth(word);
    const used = lineWidths.at(-1) ?? 0;
    if (used + width <= maxTextWidth) {
      lineWidths[lineWidths.length - 1] = used + width;
      continue;
    }
    if (word.trim() === "") continue;
    if (used === 0) lineWidths.pop();
    const fullLines = Math.floor(width / maxTextWidth);
    lineWidths.push(...Array.from({ length: fullLines }, () => maxTextWidth), width % maxTextWidth);
  }
  return lineWidths;
}

const capitalExtraWidth = 2.5;
const wideExtraWidth = 6.5;

function toLabelWidth(text: string): number {
  return (
    toTextWidth(text) +
    (text.match(/[A-LN-VX-Z&]/gu)?.length ?? 0) * capitalExtraWidth +
    (text.match(/[MW@%mw]/gu)?.length ?? 0) * wideExtraWidth
  );
}
