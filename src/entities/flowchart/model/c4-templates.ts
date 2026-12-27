import { t } from "../../../shared/lib/i18n";
import type {
  EdgeType,
  FlowchartDiagram,
  FlowchartEdge,
  FlowchartGroup,
  FlowchartMode,
  FlowchartNode,
  FlowchartNodeKind,
} from "./types";
import { resolveFlowchartNodeKind } from "./flowchart-node-kinds";

type SampleNode = {
  readonly description?: string;
  readonly groupId?: string;
  readonly id: string;
  readonly kind: FlowchartNodeKind;
  readonly label: string;
  readonly technology?: string;
  readonly x: number;
  readonly y: number;
};

type SampleEdge = {
  readonly from: string;
  readonly label: string;
  readonly technology?: string;
  readonly to: string;
  /** 線の種類。無いときは実線の矢印。 */
  readonly type?: EdgeType;
};

const templateTimestamp = "2026-11-27T00:00:00.000Z";

/**
 * ひな形は c4model.com の各図の定義に合わせる。
 * - タイトルに図の種類と範囲を書く（Notation: 「Every diagram should have a title describing the diagram type and scope」）。
 * - 矢印は一方向にし、「使う」の一語ではなく向きに合った説明を書く（Notation の Relationships）。
 * - コンテナ同士の矢印には技術・プロトコルを書く。
 */
export const c4ContextTemplate = createC4Template({
  id: "c4-context-template",
  mode: "c4-context",
  title: t("システムコンテキスト図: 注文システム"),
  groups: [],
  nodes: [
    {
      id: "node_1",
      kind: "c4-person",
      label: t("顧客"),
      description: t("商品を注文する人"),
      x: 40,
      y: 140,
    },
    {
      id: "node_2",
      kind: "c4-system",
      label: t("注文システム"),
      description: t("注文を受け付けて管理する"),
      x: 360,
      y: 140,
    },
    {
      id: "node_3",
      kind: "c4-external-system",
      label: t("決済サービス"),
      description: t("カード決済を代行する"),
      x: 700,
      y: 140,
    },
  ],
  edges: [
    { from: "node_1", label: t("商品を注文する"), to: "node_2" },
    { from: "node_2", label: t("支払いを依頼する"), to: "node_3" },
  ],
});

export const c4ContainerTemplate = createC4Template({
  id: "c4-container-template",
  mode: "c4-container",
  title: t("コンテナ図: 注文システム"),
  groups: [{ id: "group_1", label: t("注文システム") }],
  nodes: [
    {
      id: "node_1",
      kind: "c4-person",
      label: t("顧客"),
      description: t("商品を注文する人"),
      x: 40,
      y: 140,
    },
    {
      id: "node_2",
      groupId: "group_1",
      kind: "c4-container",
      label: t("Web アプリ"),
      technology: "React",
      description: t("注文画面をブラウザに表示する"),
      x: 400,
      y: 140,
    },
    {
      id: "node_3",
      groupId: "group_1",
      kind: "c4-container",
      label: "API",
      technology: "Node.js",
      description: t("注文を受け付ける"),
      x: 760,
      y: 140,
    },
    {
      id: "node_4",
      groupId: "group_1",
      kind: "c4-database",
      label: t("注文データベース"),
      technology: "PostgreSQL",
      description: t("注文を保存する"),
      x: 760,
      y: 360,
    },
    {
      id: "node_5",
      kind: "c4-external-system",
      label: t("決済サービス"),
      description: t("カード決済を代行する"),
      x: 1140,
      y: 140,
    },
  ],
  edges: [
    { from: "node_1", label: t("商品を選んで注文する"), to: "node_2" },
    { from: "node_2", label: t("注文を送る"), technology: "JSON/HTTPS", to: "node_3" },
    { from: "node_3", label: t("注文を読み書きする"), technology: "SQL", to: "node_4" },
    { from: "node_3", label: t("支払いを依頼する"), technology: "HTTPS", to: "node_5" },
  ],
});

export const c4ComponentTemplate = createC4Template({
  id: "c4-component-template",
  mode: "c4-component",
  title: t("コンポーネント図: 注文システム - API"),
  // コンポーネント図の範囲はコンテナ（API）。同じシステムのコンテナも並べるので、システムの境界で囲む。
  groups: [
    { id: "group_1", label: t("注文システム") },
    { id: "group_2", label: "API", parentGroupId: "group_1" },
  ],
  nodes: [
    {
      id: "node_1",
      groupId: "group_1",
      kind: "c4-container",
      label: t("Web アプリ"),
      technology: "React",
      description: t("注文画面をブラウザに表示する"),
      x: 40,
      y: 140,
    },
    {
      id: "node_2",
      groupId: "group_2",
      kind: "c4-component",
      label: t("注文コントローラー"),
      technology: "Express",
      description: t("注文の要求を受け取る"),
      x: 400,
      y: 140,
    },
    {
      id: "node_3",
      groupId: "group_2",
      kind: "c4-component",
      label: t("注文サービス"),
      technology: "TypeScript",
      description: t("注文の決まりを守って処理する"),
      x: 760,
      y: 140,
    },
    {
      id: "node_4",
      groupId: "group_1",
      kind: "c4-database",
      label: t("注文データベース"),
      technology: "PostgreSQL",
      description: t("注文を保存する"),
      x: 760,
      y: 360,
    },
    {
      id: "node_5",
      kind: "c4-external-system",
      label: t("決済サービス"),
      description: t("カード決済を代行する"),
      x: 1140,
      y: 140,
    },
  ],
  edges: [
    { from: "node_1", label: t("注文を送る"), technology: "JSON/HTTPS", to: "node_2" },
    { from: "node_2", label: t("注文の処理を頼む"), to: "node_3" },
    { from: "node_3", label: t("注文を読み書きする"), technology: "SQL", to: "node_4" },
    { from: "node_3", label: t("支払いを依頼する"), technology: "HTTPS", to: "node_5" },
  ],
});

export function createC4Template(input: {
  readonly edges: readonly SampleEdge[];
  readonly groups: readonly Omit<FlowchartGroup, "direction" | "order">[];
  readonly id: string;
  readonly mode: Exclude<FlowchartMode, "standard">;
  readonly nodes: readonly SampleNode[];
  readonly title: string;
}): FlowchartDiagram {
  return {
    id: input.id,
    mode: input.mode,
    title: input.title,
    type: "flowchart",
    // C4 のノードは左右につなぎ口があるため、自動整列も左から右へ並べる。
    direction: "LR",
    groups: input.groups.map((group, index) => ({ ...group, order: index + 1 })),
    nodes: input.nodes.map((node, index) => toTemplateNode(node, index + 1)),
    edges: input.edges.map((edge, index): FlowchartEdge => ({
      id: `edge_${index + 1}`,
      from: { id: edge.from, type: "node" },
      label: edge.label,
      order: index + 1,
      technology: edge.technology,
      to: { id: edge.to, type: "node" },
      type: edge.type ?? "normal-arrow",
    })),
    createdAt: templateTimestamp,
    updatedAt: templateTimestamp,
  };
}

function toTemplateNode(node: SampleNode, order: number): FlowchartNode {
  return {
    id: node.id,
    description: node.description,
    groupId: node.groupId,
    kind: node.kind,
    label: node.label,
    order,
    position: { x: node.x, y: node.y },
    shape: resolveFlowchartNodeKind(node.kind)?.shape ?? "process",
    technology: node.technology,
  };
}
