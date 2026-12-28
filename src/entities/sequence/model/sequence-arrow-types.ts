import { t } from "../../../shared/lib/i18n";
import type { SequenceArrowType } from "./sequence-diagram-types";

export type SequenceArrowMarker = "arrow" | "both-arrows" | "cross" | "none" | "open";

export type SequenceArrowTypeDefinition = {
  readonly canvasStyle: {
    readonly isDotted: boolean;
    readonly marker: SequenceArrowMarker;
  };
  readonly id: SequenceArrowType;
  readonly label: string;
  readonly mermaidOperator: string;
};

const syncArrowType = {
  canvasStyle: { isDotted: false, marker: "arrow" },
  id: "sync",
  label: t("同期呼び出し"),
  mermaidOperator: "->>",
} as const satisfies SequenceArrowTypeDefinition;

export const sequenceArrowTypes = [
  syncArrowType,
  {
    canvasStyle: { isDotted: true, marker: "arrow" },
    id: "async",
    label: t("点線メッセージ"),
    mermaidOperator: "-->>",
  },
  {
    canvasStyle: { isDotted: true, marker: "arrow" },
    id: "reply",
    label: t("返信"),
    mermaidOperator: "-->>",
  },
  {
    canvasStyle: { isDotted: false, marker: "none" },
    id: "solid-line",
    label: t("実線のみ"),
    mermaidOperator: "->",
  },
  {
    canvasStyle: { isDotted: true, marker: "none" },
    id: "dotted-line",
    label: t("点線のみ"),
    mermaidOperator: "-->",
  },
  {
    canvasStyle: { isDotted: false, marker: "both-arrows" },
    id: "bidirectional-solid-arrow",
    label: t("双方向メッセージ"),
    mermaidOperator: "<<->>",
  },
  {
    canvasStyle: { isDotted: true, marker: "both-arrows" },
    id: "bidirectional-dotted-arrow",
    label: t("双方向点線メッセージ"),
    mermaidOperator: "<<-->>",
  },
  {
    canvasStyle: { isDotted: false, marker: "cross" },
    id: "solid-cross",
    label: t("終了メッセージ"),
    mermaidOperator: "-x",
  },
  {
    canvasStyle: { isDotted: true, marker: "cross" },
    id: "dotted-cross",
    label: t("点線終了メッセージ"),
    mermaidOperator: "--x",
  },
  {
    canvasStyle: { isDotted: false, marker: "open" },
    id: "solid-open-arrow",
    label: t("非同期メッセージ"),
    mermaidOperator: "-)",
  },
  {
    canvasStyle: { isDotted: true, marker: "open" },
    id: "dotted-open-arrow",
    label: t("点線非同期メッセージ"),
    mermaidOperator: "--)",
  },
] as const satisfies readonly SequenceArrowTypeDefinition[];

const sequenceArrowTypeById = new Map(
  sequenceArrowTypes.map((arrowType) => [arrowType.id, arrowType]),
);
const sequenceArrowTypeIds = new Set<string>(sequenceArrowTypes.map((arrowType) => arrowType.id));

export function isSequenceArrowType(value: unknown): value is SequenceArrowType {
  return typeof value === "string" && sequenceArrowTypeIds.has(value);
}

export function resolveSequenceArrowType(
  arrowType: SequenceArrowType,
): SequenceArrowTypeDefinition {
  return sequenceArrowTypeById.get(arrowType) ?? syncArrowType;
}

export function toSequenceArrowType(value: string | null): SequenceArrowType | undefined {
  return isSequenceArrowType(value) ? value : undefined;
}
