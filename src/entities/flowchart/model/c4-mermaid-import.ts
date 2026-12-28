import {
  c4BoundaryTypeLabels,
  c4GroupMermaidClasses,
  getFlowchartGroupNotation,
  isFlowchartMode,
} from "./flowchart-node-kinds";
import {
  deploymentNodeTypeLabel,
  type FlowchartNodeKindDefinition,
} from "./c4-node-kind-definitions";
import type { FlowchartEdge, FlowchartGroup, FlowchartMode, FlowchartNode } from "./types";

/**
 * C4 の図と DFD を Mermaid に書き出すときに残す、モードの印。Mermaid はコメントとして無視する。
 * 読み込むときにこの印を見て、同じ種類の図に戻す。
 */
const modeCommentPrefix = "%% sagyoba-mode:";
const modeCommentPattern = /^%% sagyoba-mode:(.*)$/u;

export function toFlowchartModeComment(mode: FlowchartMode | undefined): readonly string[] {
  return mode === undefined || mode === "standard" ? [] : [`  ${modeCommentPrefix} ${mode}`];
}

/** Mermaid のコードからモードの印を読む。印がなければ undefined。 */
export function readFlowchartModeComment(code: string): FlowchartMode | undefined {
  const mode = code
    .split(/\r?\n/u)
    .flatMap((line) => modeCommentPattern.exec(line.trim())?.[1] ?? [])
    .at(0)
    ?.trim();

  return isFlowchartMode(mode) ? mode : undefined;
}

/**
 * 印のない Mermaid でも、C4 の classDef が付いていれば段階を推し量る。
 * インフラノードがあればデプロイメント図、コンポーネントがあればコンポーネント図、
 * 対象のソフトウェアシステムがあればシステムコンテキスト図、それ以外はコンテナ図とする。
 * システムランドスケープ図はシステムコンテキスト図と同じ種類を使うので、印がなければ推し量れない。
 */
export function inferC4Mode(
  kinds: readonly (FlowchartNodeKindDefinition | undefined)[],
): FlowchartMode | undefined {
  const kindIds = new Set(kinds.flatMap((kind) => kind?.id ?? []));

  if (kindIds.size === 0) return undefined;
  if (kindIds.has("c4-infrastructure-node")) return "c4-deployment";
  if (kindIds.has("c4-component")) return "c4-component";
  if (kindIds.has("c4-system")) return "c4-context";
  return "c4-container";
}

/** 「名前／[種類: 技術]／説明」と書いたラベルを、名前・技術・説明に分ける。 */
export function fromC4NodeLabel(
  text: string,
  kind: FlowchartNodeKindDefinition,
): Pick<FlowchartNode, "description" | "label" | "technology"> {
  const lines = text.split("\n");
  const typeLinePattern = new RegExp(`^\\[${escapeRegExp(kind.typeLabel)}(?::\\s*(.*))?\\]$`, "u");
  const typeLineIndex = lines.findIndex((line) => typeLinePattern.test(line.trim()));

  if (typeLineIndex === -1) {
    return { label: text };
  }

  const technology = kind.hasTechnology
    ? readTypeLineTechnology(typeLinePattern, lines[typeLineIndex])
    : "";
  const description = lines
    .slice(typeLineIndex + 1)
    .join("\n")
    .trim();

  return {
    label: lines.slice(0, typeLineIndex).join("\n"),
    ...(description === "" ? {} : { description }),
    ...(technology === "" ? {} : { technology }),
  };
}

function readTypeLineTechnology(pattern: RegExp, line: string | undefined): string {
  return pattern.exec(line?.trim() ?? "")?.[1]?.trim() ?? "";
}

/** 「説明／[技術]」と書いた矢印のラベルを、説明と技術に分ける。 */
export function fromC4EdgeLabel(text: string): Pick<FlowchartEdge, "label" | "technology"> {
  const lines = text.split("\n");
  const technology = /^\[(.*)\]$/u.exec(lines.at(-1)?.trim() ?? "")?.[1]?.trim();

  if (technology === undefined || technology === "") {
    return { label: text };
  }

  return { label: lines.slice(0, -1).join("\n"), technology };
}

/** 「名前 [デプロイメントノード: 技術] x台数」。技術と台数は無くてもよい。 */
const deploymentNodeLabelPattern = new RegExp(
  `^(.*) \\[${deploymentNodeTypeLabel}(?::\\s*(.*?))?\\](?: x(\\S+))?$`,
  "su",
);

type C4GroupContent = Pick<FlowchartGroup, "instances" | "kind" | "label" | "technology">;

/**
 * グループのラベルから、書き出しで添えた種類を外す。
 * - 境界: 末尾の「 [ソフトウェアシステム]」「 [コンテナ]」を外す。
 * - デプロイメントノード: 末尾の「 [デプロイメントノード: 技術] x台数」を外し、技術と台数に分ける。
 * - デプロイメント図のグループ: subgraph に c4Group の class が付いた枠。種類を添えないので、そのまま名前にする。
 * - ランドスケープ図のグループ: 種類を添えないので、そのまま名前にする。
 */
export function fromC4GroupLabel(
  text: string,
  mode: FlowchartMode,
  classNames: readonly string[] = [],
): C4GroupContent {
  const notation = getFlowchartGroupNotation(mode);

  if (notation === "deployment-node") {
    return classNames.includes(c4GroupMermaidClasses.group.className)
      ? { kind: "group", label: text }
      : fromDeploymentNodeLabel(text);
  }

  if (notation === "boundary") return { label: removeBoundaryTypeLabel(text) };
  return { label: text };
}

function fromDeploymentNodeLabel(text: string): C4GroupContent {
  const match = deploymentNodeLabelPattern.exec(text);

  if (match === null) {
    return { label: text };
  }

  const technology = match[2]?.trim() ?? "";
  const instances = match[3] ?? "";

  return {
    label: match[1] ?? "",
    ...(technology === "" ? {} : { technology }),
    ...(instances === "" ? {} : { instances }),
  };
}

function removeBoundaryTypeLabel(text: string): string {
  const suffix = c4BoundaryTypeLabels
    .map((label) => ` [${label}]`)
    .find((candidate) => text.endsWith(candidate));

  return suffix === undefined ? text : text.slice(0, -suffix.length);
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}
