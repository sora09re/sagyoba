import {
  deploymentNodeTypeLabel,
  getFlowchartBoundaryLabel,
  getGroupNotation,
  resolveFlowchartNodeKind,
} from "./flowchart-node-kinds";
import type { FlowchartEdge, FlowchartGroup, FlowchartMode, FlowchartNode } from "./types";

/**
 * C4 の要素として表示する3行（名前／[種類: 技術]／説明）。
 * 種類は c4model.com の表記にならい、抽象化の段階（人・ソフトウェアシステム・コンテナ・コンポーネント）を書く。
 */
export type C4NodeText = {
  readonly description: string;
  readonly name: string;
  readonly typeLine: string;
};

type C4NodeSource = Pick<FlowchartNode, "description" | "kind" | "label" | "technology">;

/** C4 の種類を持つノードなら、表示する3行を返す。C4 の種類でなければ undefined。 */
export function toC4NodeText(node: C4NodeSource): C4NodeText | undefined {
  const kind = resolveFlowchartNodeKind(node.kind);

  if (kind === undefined) {
    return undefined;
  }

  const technology = kind.hasTechnology ? (node.technology?.trim() ?? "") : "";

  return {
    description: node.description?.trim() ?? "",
    name: node.label,
    typeLine: technology === "" ? `[${kind.typeLabel}]` : `[${kind.typeLabel}: ${technology}]`,
  };
}

/** 矢印に表示する1行。技術の行は、ラベルの行より小さい文字で書く。 */
export type EdgeDisplayLine = { readonly kind: "label" | "technology"; readonly text: string };

/** 矢印に表示する行。技術があれば、c4model.com の見本のように説明の次の行へ「[HTTPS]」と書く。 */
export function toEdgeDisplayLines(
  edge: Pick<FlowchartEdge, "label" | "technology">,
): readonly EdgeDisplayLine[] {
  const labelLines = edge.label === "" ? [] : edge.label.split("\n");
  const technology = edge.technology?.trim() ?? "";

  return [
    ...labelLines.map((text) => ({ kind: "label" as const, text })),
    ...(technology === "" ? [] : [{ kind: "technology" as const, text: `[${technology}]` }]),
  ];
}

/** 矢印に表示するラベル。行は改行でつなぐ。 */
export function toEdgeDisplayLabel(edge: Pick<FlowchartEdge, "label" | "technology">): string {
  return toEdgeDisplayLines(edge)
    .map((line) => line.text)
    .join("\n");
}

type GroupSource = Pick<
  FlowchartGroup,
  "id" | "instances" | "kind" | "label" | "parentGroupId" | "technology"
>;

/**
 * グループのラベルに添える種類（[ ] の中身）。種類を添えない枠（C4 以外のモードと、ランドスケープ図・デプロイメント図のグループ）では undefined。
 * - コンテナ図・コンポーネント図の境界: 「ソフトウェアシステム」か「コンテナ」。
 *   コンポーネント図では、中に別のグループを持つ境界をソフトウェアシステム、それ以外をコンテナとする。
 * - デプロイメント図のデプロイメントノード: 「デプロイメントノード: 技術」（c4model.com の見本の「[Deployment Node: nginx]」）。
 */
export function getGroupTypeLabel(
  group: Pick<GroupSource, "id" | "kind" | "technology">,
  groups: readonly Pick<GroupSource, "parentGroupId">[],
  mode: FlowchartMode | undefined,
): string | undefined {
  const notation = getGroupNotation(group, mode);

  if (notation === "boundary") {
    return getFlowchartBoundaryLabel(
      mode,
      groups.some((candidate) => candidate.parentGroupId === group.id),
    );
  }

  if (notation !== "deployment-node") return undefined;
  const technology = group.technology?.trim() ?? "";

  return technology === "" ? deploymentNodeTypeLabel : `${deploymentNodeTypeLabel}: ${technology}`;
}

/**
 * デプロイメントノードの台数の表示（c4model.com の見本の「x4」「x1..10」）。
 * デプロイメントノードで台数があるときだけ返す。
 */
export function toGroupInstancesLabel(
  group: Pick<GroupSource, "instances" | "kind">,
  mode: FlowchartMode | undefined,
): string | undefined {
  const instances = group.instances?.trim() ?? "";

  return getGroupNotation(group, mode) === "deployment-node" && instances !== ""
    ? `x${instances}`
    : undefined;
}

/**
 * グループに表示するラベル。C4 のモードでは「注文システム [ソフトウェアシステム]」
 * 「Web サーバー [デプロイメントノード: nginx]」のように種類を添える。
 * デプロイメントノードに台数があれば、最後に「 x1..10」のように添える。
 */
export function toGroupDisplayLabel(
  group: GroupSource,
  groups: readonly GroupSource[],
  mode: FlowchartMode | undefined,
): string {
  const typeLabel = getGroupTypeLabel(group, groups, mode);
  const instancesLabel = toGroupInstancesLabel(group, mode);

  const label = typeLabel === undefined ? group.label : `${group.label} [${typeLabel}]`;

  return instancesLabel === undefined ? label : `${label} ${instancesLabel}`;
}
