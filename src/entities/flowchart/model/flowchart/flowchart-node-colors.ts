import { t } from "../../../../shared/lib/i18n";
import type { FlowchartNodeColor } from "../studio-file/types";

export type FlowchartNodeColorDefinition = {
  readonly id: FlowchartNodeColor;
  readonly label: string;
  readonly fill: string;
  readonly stroke: string;
  readonly text: string;
};

type StyleDeclaration = {
  readonly property: string;
  readonly value: string;
};

const text = "#1f2937";

/** 箱に選べる色。Mermaid の style にも同じ値を書くので、明るい・暗いテーマで同じ色にする。 */
export const flowchartNodeColors: readonly FlowchartNodeColorDefinition[] = [
  { id: "red", label: t("赤"), fill: "#fecaca", stroke: "#dc2626", text },
  { id: "orange", label: t("オレンジ"), fill: "#fed7aa", stroke: "#ea580c", text },
  { id: "yellow", label: t("黄"), fill: "#fef08a", stroke: "#ca8a04", text },
  { id: "green", label: t("緑"), fill: "#bbf7d0", stroke: "#16a34a", text },
  { id: "blue", label: t("青"), fill: "#bfdbfe", stroke: "#2563eb", text },
  { id: "purple", label: t("紫"), fill: "#e9d5ff", stroke: "#9333ea", text },
  { id: "pink", label: t("ピンク"), fill: "#fbcfe8", stroke: "#db2777", text },
  { id: "gray", label: t("グレー"), fill: "#e5e7eb", stroke: "#6b7280", text },
];

export function resolveFlowchartNodeColor(
  value: unknown,
): FlowchartNodeColorDefinition | undefined {
  return flowchartNodeColors.find((color) => color.id === value);
}

export function toNodeColorStyle(color: FlowchartNodeColorDefinition): string {
  return `fill:${color.fill},stroke:${color.stroke},color:${color.text}`;
}

/** Mermaid の style の指定（fill:#fecaca など）から、選べる色を引く。同じ項目は後ろの指定が勝つ。 */
export function findNodeColorByStyles(styles: readonly string[]): FlowchartNodeColor | undefined {
  const values = new Map(
    toDeclarations(styles.join(",")).map(({ property, value }) => [property, value]),
  );

  return flowchartNodeColors.find(
    (color) =>
      values.get("fill") === color.fill &&
      values.get("stroke") === color.stroke &&
      values.get("color") === color.text,
  )?.id;
}

/** style の指定から、選べる色の分を除く。ほかの指定（stroke-width など）は書かれたまま残す。 */
export function removeNodeColorStyle(style: string): string {
  const color = resolveFlowchartNodeColor(findNodeColorByStyles([style]));
  if (color === undefined) return style;

  return style
    .split(",")
    .filter((declaration) =>
      toDeclarations(declaration).every(
        ({ property }) => property !== "fill" && property !== "stroke" && property !== "color",
      ),
    )
    .join(",")
    .trim();
}

function toDeclarations(style: string): readonly StyleDeclaration[] {
  return style.split(",").flatMap((declaration) => {
    const [property, value] = declaration.split(":");
    return value === undefined
      ? []
      : [{ property: property.trim().toLowerCase(), value: value.trim().toLowerCase() }];
  });
}
