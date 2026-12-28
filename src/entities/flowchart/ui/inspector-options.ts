import { t } from "../../../shared/lib/i18n";
import type {
  EdgeType,
  FlowchartDirection,
  FlowchartGroup,
  FlowchartGroupKind,
  FlowchartMode,
  FlowchartNodeKind,
  NodeShape,
} from "../model/types";
import { dfdNodeShapes, isDfdMode } from "../model/dfd";
import {
  flowchartEdgeTypes,
  isEdgeType,
  unidirectionalEdgeTypes,
} from "../model/flowchart-edge-types";
import {
  flowchartNodeShapes,
  isNodeShape,
  normalizeNodeShape,
  resolveNodeShape,
} from "../model/flowchart-shapes";
import {
  getFlowchartNodeKindsForMode,
  isC4Mode,
  isFlowchartNodeKind,
} from "../model/flowchart-node-kinds";

const flowchartDirections = [
  "TB",
  "LR",
  "BT",
  "RL",
] as const satisfies readonly FlowchartDirection[];

const directionLabel = {
  BT: t("上"),
  LR: t("右"),
  RL: t("左"),
  TB: t("下"),
} as const satisfies Record<FlowchartDirection, string>;

const directionOptions = flowchartDirections.map((direction) => ({
  label: directionLabel[direction],
  value: direction,
}));

const groupDefaultDirectionValue = "diagram-default";

/** グループの向きの選択肢。先頭は「図の向きに従う」。 */
export const groupDirectionOptions = [
  { label: t("図の向きに従う"), value: groupDefaultDirectionValue },
  ...directionOptions,
];

/**
 * デプロイメント図の枠の種類の選択肢。c4model.com の見本の key の「Deployment Node」（実線の枠）と
 * 「Group」（点線の枠。デプロイメントノードではないまとまり）。
 */
export const groupKindOptions = [
  { label: t("デプロイメントノード"), value: "deployment-node" },
  { label: t("グループ"), value: "group" },
] as const satisfies readonly { label: string; value: FlowchartGroupKind }[];

export function toGroupKindValue(group: Pick<FlowchartGroup, "kind">): FlowchartGroupKind {
  return group.kind ?? "deployment-node";
}

export function toGroupKind(value: string | null): FlowchartGroupKind {
  return value === "group" ? "group" : "deployment-node";
}

/** 台数の欄の入力の例。表示では先頭に「x」を付ける。 */
export const groupInstancesPlaceholder = t("例: 4、1..10");

export function toGroupDirectionValue(direction: FlowchartDirection | undefined): string {
  return direction ?? groupDefaultDirectionValue;
}

export function toGroupDirection(value: string | null): FlowchartDirection | undefined {
  return value === groupDefaultDirectionValue ? undefined : toFlowchartDirection(value);
}

/** 線種の選択肢。C4 では一方向の矢印だけを選べる。 */
export function getEdgeTypeOptions(
  mode: FlowchartMode | undefined,
): readonly { readonly label: string; readonly value: EdgeType }[] {
  return (isC4Mode(mode) ? unidirectionalEdgeTypes : flowchartEdgeTypes).map((edgeType) => ({
    label: edgeType.label,
    value: edgeType.id,
  }));
}

/**
 * 箱の形の選択肢。DFD では、要素の3種類だけを選べる。
 * ファイルにほかの形が書いてあれば、今の形として、それも並べる。
 */
export function getNodeShapeOptions(
  mode: FlowchartMode | undefined,
  current: NodeShape,
): readonly { readonly label: string; readonly value: NodeShape }[] {
  const shapes: readonly { readonly id: NodeShape; readonly label: string }[] = isDfdMode(mode)
    ? dfdNodeShapes
    : flowchartNodeShapes;
  const listed = shapes.some((shape) => shape.id === current)
    ? shapes
    : [...shapes, resolveNodeShape(current)];

  return listed.map((shape) => ({ label: shape.label, value: shape.id }));
}

export function getNodeKindOptions(
  mode: FlowchartMode | undefined,
): readonly { readonly label: string; readonly value: FlowchartNodeKind }[] {
  return getFlowchartNodeKindsForMode(mode).map((kind) => ({
    label: kind.label,
    value: kind.id,
  }));
}

function toFlowchartDirection(value: string | null): FlowchartDirection | undefined {
  if (value === "TB" || value === "LR" || value === "BT" || value === "RL") {
    return value;
  }

  return undefined;
}

export function toEdgeType(value: string | null): EdgeType | undefined {
  if (isEdgeType(value)) {
    return value;
  }

  return undefined;
}

export function toNodeShape(value: string | null): NodeShape | undefined {
  if (isNodeShape(value)) {
    return normalizeNodeShape(value);
  }

  return undefined;
}

export function toFlowchartNodeKind(value: string | null): FlowchartNodeKind | undefined {
  if (isFlowchartNodeKind(value)) {
    return value;
  }

  return undefined;
}
