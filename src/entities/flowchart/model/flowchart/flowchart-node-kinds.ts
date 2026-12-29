import { dfdNodeShapes, isDfdMode } from "./dfd";
import type {
  C4Mode,
  FlowchartGroup,
  FlowchartMode,
  FlowchartNodeKind,
  NodeShape,
} from "../studio-file/types";
import {
  componentKind,
  containerKind,
  containerTypeLabel,
  databaseKind,
  externalSystemKind,
  infrastructureNodeKind,
  landscapeExternalSystemKind,
  landscapeSystemKind,
  personKind,
  queueKind,
  softwareSystemTypeLabel,
  systemKind,
  type FlowchartNodeKindDefinition,
} from "./c4-node-kind-definitions";

export type { FlowchartNodeKindDefinition } from "./c4-node-kind-definitions";
export { deploymentNodeTypeLabel } from "./c4-node-kind-definitions";

/**
 * C4 の図でグループ（枠）が表すもの。
 * - boundary: ソフトウェアシステムやコンテナの境界。破線の枠で、ラベルに「[ソフトウェアシステム]」のように種類を添える。
 * - deployment-node: デプロイメントノード。実線の枠で、ラベルに「[デプロイメントノード: 技術]」を添える。
 * - group: 会社や部門のような範囲のまとまり（c4model.com の図の key の「Group」）。点線の枠で、種類を添えない。
 *   デプロイメント図では、デプロイメントノードではないまとまり（クラウドの事業者や会社）に使う。
 */
export type FlowchartGroupNotation = "boundary" | "deployment-node" | "group";

type FlowchartModeDefinition = {
  /**
   * 境界の種類。boundary の枠のラベルに「[ソフトウェアシステム]」のように添える。
   * boundary 以外の枠では undefined。
   */
  readonly boundaryLabel: ((hasChildGroups: boolean) => string) | undefined;
  /** グループが表すもの。グループを持たないシステムコンテキスト図では undefined。 */
  readonly groupNotation: FlowchartGroupNotation | undefined;
  /** 矢印に技術・プロトコルを書くか。システムコンテキスト図とシステムランドスケープ図では書かない。 */
  readonly hasEdgeTechnology: boolean;
  readonly nodeKinds: readonly FlowchartNodeKindDefinition[];
};

/**
 * 段階ごとに使う要素と境界。c4model.com の各図の「Primary elements」と「Supporting elements」に合わせる。
 * - システムコンテキスト図: 対象のソフトウェアシステムと、直接つながる人・ソフトウェアシステム。
 * - コンテナ図: 対象のシステムの中のコンテナと、直接つながる人・ソフトウェアシステム。
 * - コンポーネント図: 対象のコンテナの中のコンポーネントと、同じシステムのコンテナ、直接つながる人・ソフトウェアシステム。
 * - システムランドスケープ図: 範囲（会社や部門など）に関わる人とソフトウェアシステム。範囲はグループの枠で囲める。
 * - デプロイメント図: 1つの環境のデプロイメントノード（入れ子の枠）と、その上のコンテナやソフトウェアシステムのインスタンス、
 *   インフラノード。
 */
const flowchartModeDefinitions = {
  "c4-component": {
    // コンテナの境界を、さらにソフトウェアシステムの境界で囲める。中にグループを持つ境界がシステム。
    boundaryLabel: (hasChildGroups) =>
      hasChildGroups ? softwareSystemTypeLabel : containerTypeLabel,
    groupNotation: "boundary",
    hasEdgeTechnology: true,
    nodeKinds: [
      componentKind,
      containerKind,
      databaseKind,
      queueKind,
      personKind,
      externalSystemKind,
    ],
  },
  "c4-container": {
    boundaryLabel: () => softwareSystemTypeLabel,
    groupNotation: "boundary",
    hasEdgeTechnology: true,
    nodeKinds: [personKind, containerKind, databaseKind, queueKind, externalSystemKind],
  },
  "c4-context": {
    boundaryLabel: undefined,
    groupNotation: undefined,
    hasEdgeTechnology: false,
    nodeKinds: [personKind, systemKind, externalSystemKind],
  },
  "c4-deployment": {
    boundaryLabel: undefined,
    groupNotation: "deployment-node",
    hasEdgeTechnology: true,
    nodeKinds: [containerKind, databaseKind, queueKind, infrastructureNodeKind, externalSystemKind],
  },
  "c4-landscape": {
    boundaryLabel: undefined,
    groupNotation: "group",
    hasEdgeTechnology: false,
    nodeKinds: [personKind, landscapeSystemKind, landscapeExternalSystemKind],
  },
} as const satisfies Record<C4Mode, FlowchartModeDefinition>;

/** Mermaid でグループ（subgraph）に付けるクラス。枠の意味ごとに線を変える（境界は破線、ノードは実線、グループは点線）。 */
export const c4GroupMermaidClasses = {
  boundary: {
    className: "c4Boundary",
    style: "fill:none,stroke:#444444,stroke-dasharray:6 4,color:#444444",
  },
  "deployment-node": {
    className: "c4DeploymentNode",
    style: "fill:none,stroke:#444444,color:#444444",
  },
  group: {
    className: "c4Group",
    style: "fill:none,stroke:#444444,stroke-dasharray:2 4,color:#444444",
  },
} as const satisfies Record<FlowchartGroupNotation, { className: string; style: string }>;

const allFlowchartNodeKinds: readonly FlowchartNodeKindDefinition[] = [
  personKind,
  systemKind,
  externalSystemKind,
  containerKind,
  databaseKind,
  queueKind,
  componentKind,
  infrastructureNodeKind,
];
const flowchartNodeKindById = new Map(allFlowchartNodeKinds.map((kind) => [kind.id, kind]));
const flowchartNodeKindIds = new Set<string>(allFlowchartNodeKinds.map((kind) => kind.id));
const flowchartModes = new Set<string>([
  "standard",
  "dfd",
  ...Object.keys(flowchartModeDefinitions),
]);

export function isFlowchartMode(value: unknown): value is FlowchartMode {
  return typeof value === "string" && flowchartModes.has(value);
}

export function getFlowchartNodeKindsForMode(
  mode: FlowchartMode | undefined,
): readonly FlowchartNodeKindDefinition[] {
  return isC4Mode(mode) ? flowchartModeDefinitions[mode].nodeKinds : [];
}

/** 種類を持たない図（フローチャートと DFD）で、足した箱の形。 */
export function getDefaultNodeShape(mode: FlowchartMode | undefined): NodeShape {
  return isDfdMode(mode) ? dfdNodeShapes[0].id : "process";
}

/** 要素の種類・枠・矢印の技術を持つモード（C4 の各図）か。 */
export function isC4Mode(mode: FlowchartMode | undefined): mode is C4Mode {
  return mode !== undefined && mode !== "standard" && mode !== "dfd";
}

/**
 * 境界（グループ）の種類。boundary の枠を持つモード（コンテナ図とコンポーネント図）でだけ返す。
 * コンポーネント図では、中にグループを持つ境界をソフトウェアシステム、それ以外をコンテナとする。
 */
export function getFlowchartBoundaryLabel(
  mode: FlowchartMode | undefined,
  hasChildGroups = false,
): string | undefined {
  return isC4Mode(mode)
    ? flowchartModeDefinitions[mode].boundaryLabel?.(hasChildGroups)
    : undefined;
}

/**
 * グループ（境界）を使えるモードか。システムコンテキスト図は1つのソフトウェアシステムを範囲にし、
 * 境界を持たないので、グループを使えない（c4model.com の System context diagram）。
 */
export function canFlowchartModeHaveGroups(mode: FlowchartMode | undefined): boolean {
  return mode !== "c4-context";
}

/** C4 のモードで、グループが表すもの。C4 以外のモードとシステムコンテキスト図では undefined。 */
export function getFlowchartGroupNotation(
  mode: FlowchartMode | undefined,
): FlowchartGroupNotation | undefined {
  return isC4Mode(mode) ? flowchartModeDefinitions[mode].groupNotation : undefined;
}

/**
 * 1つのグループ（枠）が表すもの。デプロイメント図では枠ごとにデプロイメントノードかグループかを選べ、
 * ほかのモードではモードで決まる。
 */
export function getGroupNotation(
  group: Pick<FlowchartGroup, "kind">,
  mode: FlowchartMode | undefined,
): FlowchartGroupNotation | undefined {
  const notation = getFlowchartGroupNotation(mode);

  return notation === "deployment-node" && group.kind === "group" ? "group" : notation;
}

/** 枠ごとにデプロイメントノードかグループかを選べるモード（デプロイメント図）か。 */
export function canFlowchartModeHaveGroupKinds(mode: FlowchartMode | undefined): boolean {
  return getFlowchartGroupNotation(mode) === "deployment-node";
}

/** C4 のモードで、矢印に技術・プロトコルを書くか。 */
export function canFlowchartModeHaveEdgeTechnology(mode: FlowchartMode | undefined): boolean {
  return isC4Mode(mode) && flowchartModeDefinitions[mode].hasEdgeTechnology;
}

export function resolveFlowchartNodeKind(
  kind: FlowchartNodeKind | undefined,
  mode?: FlowchartMode,
): FlowchartNodeKindDefinition | undefined {
  const modeKinds = getFlowchartNodeKindsForMode(mode);

  if (kind === undefined) {
    return modeKinds[0];
  }

  // 同じ種類でも、モードによって選ぶときの名前が違う（ランドスケープ図の「範囲の中」など）。
  return modeKinds.find((candidate) => candidate.id === kind) ?? flowchartNodeKindById.get(kind);
}

/** Mermaid の classDef の名前（c4Person など）から、要素の種類を引く。読み込みで使う。 */
export function resolveFlowchartNodeKindByMermaidClass(
  classNames: readonly string[],
): FlowchartNodeKindDefinition | undefined {
  return allFlowchartNodeKinds.find((kind) => classNames.includes(kind.mermaidClassName));
}

/** 境界のラベルに添える種類（「[ソフトウェアシステム]」など）として使う名前。読み込みで外す。 */
export const c4BoundaryTypeLabels: readonly string[] = [
  softwareSystemTypeLabel,
  containerTypeLabel,
];

export function isFlowchartNodeKind(value: unknown): value is FlowchartNodeKind {
  return typeof value === "string" && flowchartNodeKindIds.has(value);
}
