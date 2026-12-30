import { escapeHtmlTags, escapeMermaidText } from "./mermaid-text";
import { toMindmapArrangementLines } from "./mindmap-arrangement";
import type { MindmapDiagram, MindmapTopic, MindmapTopicShape } from "./types";

type ShapeNotation = {
  readonly close: string;
  readonly open: string;
  readonly mermaidType: number;
};

const shapeNotations = {
  bang: { close: "((", open: "))", mermaidType: 5 },
  circle: { close: "))", open: "((", mermaidType: 3 },
  cloud: { close: "(", open: ")", mermaidType: 4 },
  default: { close: "", open: "", mermaidType: 0 },
  hexagon: { close: "}}", open: "{{", mermaidType: 6 },
  rounded: { close: ")", open: "(", mermaidType: 1 },
  square: { close: "]", open: "[", mermaidType: 2 },
} as const satisfies Record<MindmapTopicShape, ShapeNotation>;

export const mindmapTopicShapes: readonly MindmapTopicShape[] = [
  "default",
  "rounded",
  "square",
  "circle",
  "cloud",
  "bang",
  "hexagon",
];

export function toMindmapTopicShape(mermaidType: number): MindmapTopicShape {
  return (
    mindmapTopicShapes.find((shape) => shapeNotations[shape].mermaidType === mermaidType) ??
    "default"
  );
}

export function generateMindmapMermaid({ mindmapModel }: MindmapDiagram): string {
  const { root } = mindmapModel;
  return [
    "mindmap",
    ...toMindmapArrangementLines(mindmapModel),
    ...(root === undefined ? [] : toBranchLines(root, 1)),
  ].join("\n");
}

function toBranchLines(topic: MindmapTopic, depth: number): readonly string[] {
  const indent = "  ".repeat(depth);
  return [
    ...toMindmapTopicLines(topic).map((line) => `${indent}${line}`),
    ...topic.children.flatMap((child) => toBranchLines(child, depth + 1)),
  ];
}

export function toMindmapTopicLines(topic: MindmapTopic): readonly string[] {
  return [
    protectStyleStatement(toDeclaration(topic)),
    ...(topic.icon === undefined ? [] : [`  ::icon(${escapeBareText(topic.icon)})`]),
    ...(topic.className === undefined ? [] : [`  :::${escapeMermaidText(topic.className)}`]),
  ];
}

function toDeclaration({ label, shape, textId }: MindmapTopic): string {
  if (shape === "default") return escapeBareText(label);
  const { close, open } = shapeNotations[shape];
  return `${escapeBareText(textId ?? "")}${open}"${escapeQuotedLabel(label)}"${close}`;
}

const bracketPattern = /[()[\]{}]/gu;
const statementStartPattern = /^(?:%%|:::|mindmap\b|-$)/iu;

/** 引用符で囲まない文字。行の始まりがコメント、クラス、図の種類、雲の形と読まれないよう、最初の文字を置き換える。 */
function escapeBareText(text: string): string {
  const escaped = escapeLabel(text).replaceAll(bracketPattern, (bracket) => toEntity(bracket));
  return statementStartPattern.test(escaped) ? `${toEntity(escaped)}${escaped.slice(1)}` : escaped;
}

/** 「"`」で始まる文字は、Mermaid が Markdown として読む。 */
function escapeQuotedLabel(text: string): string {
  return escapeLabel(text).replaceAll('"', "#quot;").replace(/^`/u, toEntity("`"));
}

/**
 * どの書き方でも置き換える文字。
 * 「%%{」は設定の指定と、「C4Container」などは C4 の図と読まれ、「&lt;」などは HTML の記号に変わる。
 */
function escapeLabel(text: string): string {
  return escapeHtmlTags(escapeMermaidText(text))
    .replaceAll(/&(?=[a-z])/giu, toEntity("&"))
    .replaceAll("%%{", `%%${toEntity("{")}`)
    .replaceAll(/C(?=4(?:Context|Container|Component|Dynamic|Deployment))/gu, toEntity("C"))
    .replaceAll("\n", "<br/>");
}

/** 「style …:…#…;」の行は、Mermaid が最後の「;」を消し、置き換えた文字が壊れる。 */
function protectStyleStatement(line: string): string {
  return /(?:style|classDef).*:\S*#/u.test(line) ? line.replaceAll(":", toEntity(":")) : line;
}

function toEntity(text: string): string {
  return `#${text.codePointAt(0)};`;
}
