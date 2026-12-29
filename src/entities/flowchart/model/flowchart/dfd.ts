import { t } from "../../../../shared/lib/i18n";
import type {
  FlowchartDiagram,
  FlowchartMode,
  FlowchartNode,
  NodeShape,
} from "../studio-file/types";

type DfdNodeShape = Extract<NodeShape, "circle" | "database" | "process">;

/** DFD（データフロー図）の要素。箱の形だけで種類が決まる。先頭が、足したときの種類。 */
export const dfdNodeShapes = [
  { id: "circle", label: t("処理") },
  { id: "process", label: t("外部の相手") },
  { id: "database", label: t("データの保管場所") },
] as const satisfies readonly { readonly id: DfdNodeShape; readonly label: string }[];

export function isDfdMode(mode: FlowchartMode | undefined): mode is "dfd" {
  return mode === "dfd";
}

/** ひな形は、データが必ず処理を通るように書く。外部の相手と保管場所は、直接つながない。 */
export const dfdTemplate: FlowchartDiagram = {
  id: "dfd-template",
  mode: "dfd",
  title: t("DFD"),
  type: "flowchart",
  direction: "LR",
  nodes: [
    toNode("customer", t("お客さん"), "process", 1, { x: 40, y: 60 }),
    toNode("accept", t("1. 注文を\n受け付ける"), "circle", 2, { x: 340, y: 40 }),
    toNode("orders", t("注文データ"), "database", 3, { x: 340, y: 300 }),
    toNode("ship", t("2. 発送を\n依頼する"), "circle", 4, { x: 660, y: 280 }),
    toNode("carrier", t("配送会社"), "process", 5, { x: 960, y: 300 }),
  ],
  edges: [
    toEdge("customer", t("注文内容"), "accept", 1),
    toEdge("accept", t("注文"), "orders", 2),
    toEdge("orders", t("配送先・注文商品"), "ship", 3),
    toEdge("ship", t("発送依頼"), "carrier", 4),
  ],
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
};

function toNode(
  id: string,
  label: string,
  shape: DfdNodeShape,
  order: number,
  position: FlowchartNode["position"],
): FlowchartNode {
  return { id, label, order, position, shape };
}

function toEdge(
  from: string,
  label: string,
  to: string,
  order: number,
): FlowchartDiagram["edges"][number] {
  return {
    id: `edge_${order}`,
    from: { id: from, type: "node" },
    label,
    order,
    to: { id: to, type: "node" },
    type: "normal-arrow",
  };
}
