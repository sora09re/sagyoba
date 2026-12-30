import { toTextWidth } from "./class-diagram-text-width";
import type { FlowPoint, FlowSize } from "./flowchart-node-geometry";
import type { MindmapModel, MindmapTopic, MindmapTopicShape } from "./types";

export type MindmapTopicLayout = {
  readonly branch: { readonly index: number; readonly parentId: string } | undefined;
  readonly depth: number;
  readonly position: FlowPoint;
  readonly size: FlowSize;
  readonly textWidth: number;
  readonly topic: MindmapTopic;
};

export function layoutMindmap({ root }: MindmapModel): readonly MindmapTopicLayout[] {
  if (root === undefined) return [];
  const measured = measureTopic(root, rootText);
  return placeTopic(measured, { branch: undefined, depth: 0, x: 0, y: -measured.height / 2 });
}

const levelGap = 96;
const siblingGap = 20;

type MeasuredTopic = {
  readonly children: readonly MeasuredTopic[];
  readonly height: number;
  readonly size: FlowSize;
  readonly textWidth: number;
  readonly topic: MindmapTopic;
};

function measureTopic(topic: MindmapTopic, textStyle: TextStyle): MeasuredTopic {
  const children = topic.children.map((child) => measureTopic(child, topicText));
  const text = toTextSize(topic.label, textStyle);
  const size = toTopicSize(topic.shape, text, textStyle);
  return {
    children,
    height: Math.max(size.height, toStackHeight(children)),
    size,
    textWidth: text.width,
    topic,
  };
}

function toStackHeight(topics: readonly MeasuredTopic[]): number {
  return (
    topics.reduce((sum, { height }) => sum + height, 0) +
    Math.max(0, topics.length - 1) * siblingGap
  );
}

function stackTopics(topics: readonly MeasuredTopic[], center: number): readonly number[] {
  let top = center - toStackHeight(topics) / 2;
  return topics.map(({ height }) => {
    const current = top;
    top += height + siblingGap;
    return current;
  });
}

type TopicPlace = FlowPoint & Pick<MindmapTopicLayout, "branch" | "depth">;

function placeTopic(
  { children, height, size, textWidth, topic }: MeasuredTopic,
  { branch, depth, x, y }: TopicPlace,
): readonly MindmapTopicLayout[] {
  const center = y + height / 2;
  const tops = stackTopics(children, center);
  return [
    { branch, depth, position: { x, y: center - size.height / 2 }, size, textWidth, topic },
    ...children.flatMap((child, index) =>
      placeTopic(child, {
        branch: { index: branch?.index ?? index, parentId: topic.id },
        depth: depth + 1,
        x: x + size.width + levelGap,
        y: tops[index],
      }),
    ),
  ];
}

type TextStyle = { readonly fontSize: number; readonly lineHeight: number };

const rootText: TextStyle = { fontSize: 18, lineHeight: 26 };
const topicText: TextStyle = { fontSize: 14, lineHeight: 20 };
const estimatedFontSize = 13;

const maxTextWidth = 224;
const minTextWidth = 28;

const shapeMargins = {
  bang: { blockPadding: 24, blockScale: 1.5, inlinePadding: 36, inlineScale: 1.3 },
  cloud: { blockPadding: 24, blockScale: 1.5, inlinePadding: 36, inlineScale: 1.4 },
  default: { blockPadding: 20, blockScale: 1, inlinePadding: 36, inlineScale: 1 },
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

function toTopicSize(shape: MindmapTopicShape, text: FlowSize, { fontSize }: TextStyle): FlowSize {
  const paddingScale = fontSize / topicText.fontSize;
  if (shape === "circle") {
    const diameter = Math.ceil(Math.hypot(text.width, text.height) + circlePadding * paddingScale);
    return { height: diameter, width: diameter };
  }
  const { blockPadding, blockScale, inlinePadding, inlineScale } = shapeMargins[shape];
  return {
    height: Math.ceil(text.height * blockScale + blockPadding * paddingScale),
    width: Math.ceil(text.width * inlineScale + inlinePadding * paddingScale),
  };
}

function toTextSize(label: string, { fontSize, lineHeight }: TextStyle): FlowSize {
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
