import { t } from "../../../../shared/lib/i18n";
import type { EdgeType } from "../studio-file/types";

type FlowchartEdgeTypeDefinition = {
  readonly id: EdgeType;
  readonly label: string;
  readonly mermaidOperator: string;
  readonly canvasStyle: {
    readonly dasharray?: string;
    readonly isHidden?: boolean;
    readonly marker: "arrow" | "both-arrows" | "circle" | "cross" | "none";
    readonly strokeWidth: number;
  };
};

const normalArrowEdgeType = {
  canvasStyle: { marker: "arrow", strokeWidth: 1.8 },
  id: "normal-arrow",
  label: t("実線矢印"),
  mermaidOperator: "-->",
} as const satisfies FlowchartEdgeTypeDefinition;

export const flowchartEdgeTypes = [
  normalArrowEdgeType,
  {
    canvasStyle: { marker: "none", strokeWidth: 1.8 },
    id: "normal-line",
    label: t("実線"),
    mermaidOperator: "---",
  },
  {
    canvasStyle: { dasharray: "6 4", marker: "arrow", strokeWidth: 1.8 },
    id: "dotted-arrow",
    label: t("点線矢印"),
    mermaidOperator: "-.->",
  },
  {
    canvasStyle: { dasharray: "6 4", marker: "none", strokeWidth: 1.8 },
    id: "dotted-line",
    label: t("点線"),
    mermaidOperator: "-.-",
  },
  {
    canvasStyle: { marker: "arrow", strokeWidth: 3 },
    id: "thick-arrow",
    label: t("太線矢印"),
    mermaidOperator: "==>",
  },
  {
    canvasStyle: { marker: "none", strokeWidth: 3 },
    id: "thick-line",
    label: t("太線"),
    mermaidOperator: "===",
  },
  {
    canvasStyle: { dasharray: "2 6", isHidden: true, marker: "none", strokeWidth: 1.8 },
    id: "invisible-line",
    label: t("非表示"),
    mermaidOperator: "~~~",
  },
  {
    canvasStyle: { marker: "circle", strokeWidth: 1.8 },
    id: "circle-arrow",
    label: t("丸付き線"),
    mermaidOperator: "--o",
  },
  {
    canvasStyle: { marker: "cross", strokeWidth: 1.8 },
    id: "cross-arrow",
    label: t("バツ付き線"),
    mermaidOperator: "--x",
  },
  {
    canvasStyle: { marker: "both-arrows", strokeWidth: 1.8 },
    id: "bidirectional-arrow",
    label: t("双方向矢印"),
    mermaidOperator: "<-->",
  },
  {
    canvasStyle: { marker: "circle", strokeWidth: 1.8 },
    id: "bidirectional-circle",
    label: t("双方向丸付き線"),
    mermaidOperator: "o--o",
  },
  {
    canvasStyle: { marker: "cross", strokeWidth: 1.8 },
    id: "bidirectional-cross",
    label: t("双方向バツ付き線"),
    mermaidOperator: "x--x",
  },
] as const satisfies readonly FlowchartEdgeTypeDefinition[];

const edgeTypeById = new Map(flowchartEdgeTypes.map((edgeType) => [edgeType.id, edgeType]));
const edgeTypeIds = new Set<string>(flowchartEdgeTypes.map((edgeType) => edgeType.id));

export function resolveEdgeType(edgeType: EdgeType): FlowchartEdgeTypeDefinition {
  return edgeTypeById.get(edgeType) ?? normalArrowEdgeType;
}

/**
 * 一方向の関係を表す線種（矢印が一つだけで、見える線）。
 * C4 では「Every line should represent a unidirectional relationship」（c4model.com の Notation）なので、これだけを使う。
 */
export const unidirectionalEdgeTypes = flowchartEdgeTypes.filter(
  (edgeType) =>
    edgeType.canvasStyle.marker === "arrow" &&
    !("isHidden" in edgeType.canvasStyle && edgeType.canvasStyle.isHidden === true),
);

export function isEdgeType(value: unknown): value is EdgeType {
  return typeof value === "string" && edgeTypeIds.has(value);
}
