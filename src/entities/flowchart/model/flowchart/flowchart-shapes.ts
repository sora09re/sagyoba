import { t } from "../../../../shared/lib/i18n";
import type { NodeShape } from "../studio-file/types";

type FlowchartNodeShapeDefinition = {
  readonly id: NodeShape;
  readonly label: string;
  readonly mermaidShape: string;
  readonly cssClassName: string;
};

const processNodeShape = {
  cssClassName: "flow-node-shape-process",
  id: "process",
  label: t("処理"),
  mermaidShape: "rect",
} as const satisfies FlowchartNodeShapeDefinition;

export const flowchartNodeShapes = [
  processNodeShape,
  {
    cssClassName: "flow-node-shape-event",
    id: "event",
    label: t("イベント"),
    mermaidShape: "rounded",
  },
  {
    cssClassName: "flow-node-shape-terminal",
    id: "terminal",
    label: t("開始/終了"),
    mermaidShape: "stadium",
  },
  {
    cssClassName: "flow-node-shape-subprocess",
    id: "subprocess",
    label: t("サブプロセス"),
    mermaidShape: "fr-rect",
  },
  {
    cssClassName: "flow-node-shape-lined-process",
    id: "lined-process",
    label: t("罫線付き処理"),
    mermaidShape: "lin-rect",
  },
  {
    cssClassName: "flow-node-shape-divided-process",
    id: "divided-process",
    label: t("分割処理"),
    mermaidShape: "div-rect",
  },
  {
    cssClassName: "flow-node-shape-multi-process",
    id: "multi-process",
    label: t("複数処理"),
    mermaidShape: "processes",
  },
  {
    cssClassName: "flow-node-shape-decision",
    id: "decision",
    label: t("分岐"),
    mermaidShape: "diam",
  },
  {
    cssClassName: "flow-node-shape-hexagon",
    id: "hexagon",
    label: t("準備"),
    mermaidShape: "hex",
  },
  {
    cssClassName: "flow-node-shape-collate",
    id: "collate",
    label: t("照合"),
    mermaidShape: "hourglass",
  },
  {
    cssClassName: "flow-node-shape-extract",
    id: "extract",
    label: t("抽出"),
    mermaidShape: "tri",
  },
  {
    cssClassName: "flow-node-shape-manual-file",
    id: "manual-file",
    label: t("手動ファイル"),
    mermaidShape: "flip-tri",
  },
  {
    cssClassName: "flow-node-shape-database",
    id: "database",
    label: t("データベース"),
    mermaidShape: "cyl",
  },
  {
    cssClassName: "flow-node-shape-stored-data",
    id: "stored-data",
    label: t("保存データ"),
    mermaidShape: "h-cyl",
  },
  {
    cssClassName: "flow-node-shape-disk-storage",
    id: "disk-storage",
    label: t("ディスク"),
    mermaidShape: "lin-cyl",
  },
  {
    cssClassName: "flow-node-shape-document",
    id: "document",
    label: t("ドキュメント"),
    mermaidShape: "doc",
  },
  {
    cssClassName: "flow-node-shape-lined-document",
    id: "lined-document",
    label: t("罫線付き文書"),
    mermaidShape: "lin-doc",
  },
  {
    cssClassName: "flow-node-shape-documents",
    id: "documents",
    label: t("複数文書"),
    mermaidShape: "docs",
  },
  {
    cssClassName: "flow-node-shape-data",
    id: "data",
    label: t("データ"),
    mermaidShape: "lean-r",
  },
  {
    cssClassName: "flow-node-shape-data-left",
    id: "data-left",
    label: t("データ（左傾き）"),
    mermaidShape: "lean-l",
  },
  {
    cssClassName: "flow-node-shape-manual-input",
    id: "manual-input",
    label: t("手入力"),
    mermaidShape: "sl-rect",
  },
  {
    cssClassName: "flow-node-shape-manual-operation",
    id: "manual-operation",
    label: t("手作業"),
    mermaidShape: "trap-b",
  },
  {
    cssClassName: "flow-node-shape-display",
    id: "display",
    label: t("表示"),
    mermaidShape: "curv-trap",
  },
  {
    cssClassName: "flow-node-shape-card",
    id: "card",
    label: t("カード"),
    mermaidShape: "notch-rect",
  },
  {
    cssClassName: "flow-node-shape-loop-limit",
    id: "loop-limit",
    label: t("ループ制限"),
    mermaidShape: "notch-pent",
  },
  {
    cssClassName: "flow-node-shape-delay",
    id: "delay",
    label: t("遅延"),
    mermaidShape: "delay",
  },
  {
    cssClassName: "flow-node-shape-asymmetric",
    id: "asymmetric",
    label: t("非対称"),
    mermaidShape: "odd",
  },
  {
    cssClassName: "flow-node-shape-circle",
    id: "circle",
    label: t("円"),
    mermaidShape: "circle",
  },
  {
    cssClassName: "flow-node-shape-junction",
    id: "junction",
    label: t("結合点"),
    mermaidShape: "f-circ",
  },
  {
    cssClassName: "flow-node-shape-fork",
    id: "fork",
    label: t("フォーク/結合"),
    mermaidShape: "fork",
  },
  {
    cssClassName: "flow-node-shape-internal-storage",
    id: "internal-storage",
    label: t("内部記憶"),
    mermaidShape: "win-pane",
  },
  {
    cssClassName: "flow-node-shape-flag",
    id: "flag",
    label: t("紙テープ"),
    mermaidShape: "flag",
  },
  {
    cssClassName: "flow-node-shape-bang",
    id: "bang",
    label: t("強調"),
    mermaidShape: "bang",
  },
  {
    cssClassName: "flow-node-shape-bolt",
    id: "bolt",
    label: t("通信リンク"),
    mermaidShape: "bolt",
  },
  {
    cssClassName: "flow-node-shape-brace",
    id: "brace",
    label: t("コメント"),
    mermaidShape: "brace",
  },
  {
    cssClassName: "flow-node-shape-brace-left",
    id: "brace-left",
    label: t("コメント（左）"),
    mermaidShape: "brace-r",
  },
  {
    cssClassName: "flow-node-shape-braces",
    id: "braces",
    label: t("コメント（両側）"),
    mermaidShape: "braces",
  },
] as const satisfies readonly FlowchartNodeShapeDefinition[];

const nodeShapeById = new Map(flowchartNodeShapes.map((shape) => [shape.id, shape]));

const normalizedNodeShapeById = new Map<string, NodeShape>(
  flowchartNodeShapes.map((shape) => [shape.id, shape.id] as const),
);

export function resolveNodeShape(shape: string): FlowchartNodeShapeDefinition {
  const nodeShape = normalizeNodeShape(shape);

  return nodeShapeById.get(nodeShape) ?? processNodeShape;
}

export function normalizeNodeShape(shape: string): NodeShape {
  return normalizedNodeShapeById.get(shape) ?? processNodeShape.id;
}

export function isNodeShape(value: unknown): value is NodeShape {
  return typeof value === "string" && normalizedNodeShapeById.has(value);
}
