import { toTextWidth } from "./class-diagram-text-width";
import type { FlowPoint, FlowSize } from "./flowchart-node-geometry";
import type { MindmapModel, MindmapTopic, MindmapTopicShape } from "./types";

type BranchSide = "left" | "right";

export type MindmapTopicLayout = {
  readonly topic: MindmapTopic;
  /** 左上の位置。根の中心を原点とする。 */
  readonly position: FlowPoint;
  readonly size: FlowSize;
} & (
  | { readonly side: "root" }
  | {
      /** 根から出る枝の番号。同じ枝のトピックは同じ番号になる。 */
      readonly branchIndex: number;
      readonly parentId: string;
      readonly side: BranchSide;
    }
);

/** 根からの深さと、上から何番目かで並べた、トピックの場所。どの箱も重ならない。 */
export function layoutMindmap({ root }: MindmapModel): readonly MindmapTopicLayout[] {
  if (root === undefined) return [];
  const branches = root.children.map((topic) => measureBranch(topic));
  const splitIndex = toSplitIndex(branches);
  const size = toMindmapTopicSize(root);
  const toSideLayouts = (side: BranchSide) => {
    const indexes = branches.flatMap((branch, index) =>
      (side === "right") === index < splitIndex ? [{ branch, index }] : [],
    );
    const tops = stackBranches(
      indexes.map(({ branch }) => branch),
      0,
    );
    return indexes.flatMap(({ branch, index }, position) =>
      placeBranch(branch, tops[position], {
        branchIndex: index,
        innerEdge: size.width / 2 + levelGap,
        parentId: root.id,
        side,
      }),
    );
  };

  return [
    { position: { x: -size.width / 2, y: -size.height / 2 }, side: "root", size, topic: root },
    ...toSideLayouts("right"),
    ...toSideLayouts("left"),
  ];
}

const levelGap = 56;
const siblingGap = 16;

type Branch = {
  readonly children: readonly Branch[];
  /** 下の枝まで含めた高さ。 */
  readonly height: number;
  readonly size: FlowSize;
  readonly topic: MindmapTopic;
};

function measureBranch(topic: MindmapTopic): Branch {
  const children = topic.children.map((child) => measureBranch(child));
  const size = toMindmapTopicSize(topic);
  return { children, height: Math.max(size.height, toStackHeight(children)), size, topic };
}

function toStackHeight(branches: readonly Branch[]): number {
  return (
    branches.reduce((sum, { height }) => sum + height, 0) +
    Math.max(0, branches.length - 1) * siblingGap
  );
}

/** 右に置く枝の数。左右の高さがいちばん近くなる所で分け、同じなら右を多くする。 */
function toSplitIndex(branches: readonly Branch[]): number {
  const differences = Array.from({ length: branches.length + 1 }, (_, index) =>
    Math.abs(toStackHeight(branches.slice(0, index)) - toStackHeight(branches.slice(index))),
  );
  return differences.lastIndexOf(Math.min(...differences));
}

/** 上から順に積んだときの、それぞれの上端。全体の中央を center に合わせる。 */
function stackBranches(branches: readonly Branch[], center: number): readonly number[] {
  let top = center - toStackHeight(branches) / 2;
  return branches.map(({ height }) => {
    const current = top;
    top += height + siblingGap;
    return current;
  });
}

type BranchPlace = {
  readonly branchIndex: number;
  /** 根に近いほうの端の、根の中心からの距離。 */
  readonly innerEdge: number;
  readonly parentId: string;
  readonly side: BranchSide;
};

function placeBranch(
  { children, height, size, topic }: Branch,
  top: number,
  { innerEdge, ...place }: BranchPlace,
): readonly MindmapTopicLayout[] {
  const center = top + height / 2;
  const tops = stackBranches(children, center);
  const x = place.side === "right" ? innerEdge : -innerEdge - size.width;
  return [
    { ...place, position: { x, y: center - size.height / 2 }, size, topic },
    ...children.flatMap((child, index) =>
      placeBranch(child, tops[index], {
        ...place,
        innerEdge: innerEdge + size.width + levelGap,
        parentId: topic.id,
      }),
    ),
  ];
}

const maxTextWidth = 224;
const minTextWidth = 28;
const lineHeight = 20;
const borderPadding = 4;

/** 形の輪郭の内側に文字が収まるよう、文字の大きさに掛ける割合と、足す余白。 */
const shapeMargins = {
  bang: { blockScale: 1.5, inlineScale: 1.3, padding: 28 },
  cloud: { blockScale: 1.5, inlineScale: 1.25, padding: 24 },
  default: { blockScale: 1, inlineScale: 1, padding: 12 },
  hexagon: { blockScale: 1, inlineScale: 1.25, padding: 20 },
  rounded: { blockScale: 1, inlineScale: 1, padding: 20 },
  square: { blockScale: 1, inlineScale: 1, padding: 20 },
} as const satisfies Record<
  Exclude<MindmapTopicShape, "circle">,
  { readonly blockScale: number; readonly inlineScale: number; readonly padding: number }
>;

/** トピックの箱の大きさ。キャンバスの箱も、この大きさで描く。 */
function toMindmapTopicSize({ label, shape }: Pick<MindmapTopic, "label" | "shape">): FlowSize {
  const text = toTextSize(label);
  if (shape === "circle") {
    const diameter = Math.ceil(Math.hypot(text.width, text.height) + 2 * borderPadding);
    return { height: diameter, width: diameter };
  }
  const { blockScale, inlineScale, padding } = shapeMargins[shape];
  return {
    height: Math.ceil(text.height * blockScale + padding * 0.8),
    width: Math.ceil(text.width * inlineScale + padding + borderPadding),
  };
}

export function toMindmapTextWidth(label: string): number {
  return toTextSize(label).width;
}

function toTextSize(label: string): FlowSize {
  const lineWidths = label.split("\n").flatMap((line) => wrapLine(line));
  return {
    height: lineWidths.length * lineHeight,
    width: Math.ceil(Math.max(minTextWidth, ...lineWidths)),
  };
}

/** 空白のない英数字は続けて1行に置き、ほかの文字はどこでも折り返す。 */
const wordPattern = /[\u0021-\u00FF]+|\s|[^\u0021-\u00FF\s]/gu;

/** 折り返した後の、それぞれの行の幅。 */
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

/** 大文字と、横に広い字は、ほかの英数字より広い。 */
const capitalExtraWidth = 2.5;
const wideExtraWidth = 6.5;

function toLabelWidth(text: string): number {
  return (
    toTextWidth(text) +
    (text.match(/[A-LN-VX-Z&]/gu)?.length ?? 0) * capitalExtraWidth +
    (text.match(/[MW@%mw]/gu)?.length ?? 0) * wideExtraWidth
  );
}
