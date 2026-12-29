/** C4 の要素の種類（c4model.com の abstractions と、デプロイメント図のインフラノード）。 */
import { t } from "../../../../shared/lib/i18n";
import type { FlowchartNodeKind, NodeShape } from "../studio-file/types";

export type FlowchartNodeKindDefinition = {
  readonly cssClassName: string;
  readonly defaultLabel: string;
  /** 「技術」を書く要素か。C4 ではコンテナとコンポーネントが技術を持つ。 */
  readonly hasTechnology: boolean;
  readonly id: FlowchartNodeKind;
  /** 種類を選ぶときの名前。データベースのように、同じ C4 の種類を形で分けたものも区別する。 */
  readonly label: string;
  readonly mermaidClassName: string;
  readonly mermaidStyle: {
    readonly fill: string;
    readonly stroke: string;
    readonly text: string;
  };
  readonly shape: NodeShape;
  /**
   * 要素に書く C4 の種類（抽象化の段階）。人・ソフトウェアシステム・コンテナ・コンポーネントのどれか。
   * データベースやキューも C4 ではコンテナなので「コンテナ」と書く。
   */
  readonly typeLabel: string;
};

const lightText = "#ffffff";
const darkText = "#000000";

const personTypeLabel = t("人");
export const softwareSystemTypeLabel = t("ソフトウェアシステム");
export const containerTypeLabel = t("コンテナ");
const componentTypeLabel = t("コンポーネント");
const infrastructureNodeTypeLabel = t("インフラノード");
/** デプロイメントノードの枠のラベルに添える種類。 */
export const deploymentNodeTypeLabel = t("デプロイメントノード");

export const personKind = {
  cssClassName: "flow-node-kind-c4-person",
  defaultLabel: t("利用者"),
  hasTechnology: false,
  id: "c4-person",
  label: t("人"),
  mermaidClassName: "c4Person",
  mermaidStyle: { fill: "#08427b", stroke: "#073b6f", text: lightText },
  shape: "terminal",
  typeLabel: personTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

export const systemKind = {
  cssClassName: "flow-node-kind-c4-system",
  defaultLabel: t("ソフトウェアシステム"),
  hasTechnology: false,
  id: "c4-system",
  label: t("ソフトウェアシステム（対象）"),
  mermaidClassName: "c4System",
  mermaidStyle: { fill: "#1168bd", stroke: "#0b4884", text: lightText },
  shape: "event",
  typeLabel: softwareSystemTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

export const externalSystemKind = {
  cssClassName: "flow-node-kind-c4-external-system",
  defaultLabel: t("外部のソフトウェアシステム"),
  hasTechnology: false,
  id: "c4-external-system",
  label: t("ソフトウェアシステム（外部）"),
  mermaidClassName: "c4ExternalSystem",
  mermaidStyle: { fill: "#999999", stroke: "#8a8a8a", text: lightText },
  shape: "event",
  typeLabel: softwareSystemTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

export const containerKind = {
  cssClassName: "flow-node-kind-c4-container",
  defaultLabel: t("コンテナ"),
  hasTechnology: true,
  id: "c4-container",
  label: t("コンテナ"),
  mermaidClassName: "c4Container",
  mermaidStyle: { fill: "#438dd5", stroke: "#3c7fc0", text: lightText },
  shape: "event",
  typeLabel: containerTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

export const databaseKind = {
  cssClassName: "flow-node-kind-c4-database",
  defaultLabel: t("データベース"),
  hasTechnology: true,
  id: "c4-database",
  label: t("コンテナ（データベース）"),
  mermaidClassName: "c4Database",
  mermaidStyle: { fill: "#438dd5", stroke: "#3c7fc0", text: lightText },
  shape: "database",
  typeLabel: containerTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

export const queueKind = {
  cssClassName: "flow-node-kind-c4-queue",
  defaultLabel: t("キュー"),
  hasTechnology: true,
  id: "c4-queue",
  label: t("コンテナ（キュー・トピック）"),
  mermaidClassName: "c4Queue",
  mermaidStyle: { fill: "#438dd5", stroke: "#3c7fc0", text: lightText },
  shape: "stored-data",
  typeLabel: containerTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

export const componentKind = {
  cssClassName: "flow-node-kind-c4-component",
  defaultLabel: t("コンポーネント"),
  hasTechnology: true,
  id: "c4-component",
  label: t("コンポーネント"),
  mermaidClassName: "c4Component",
  mermaidStyle: { fill: "#85bbf0", stroke: "#78a8d8", text: darkText },
  shape: "event",
  typeLabel: componentTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

/**
 * インフラノード（c4model.com の Deployment diagram の supporting elements）。
 * DNS、ロードバランサー、ファイアウォールのように、コンテナではないが配置の通り道になるもの。
 * 公式の見本の楕円の形は使わず、四角にして、塗りのない枠で描く。
 */
export const infrastructureNodeKind = {
  cssClassName: "flow-node-kind-c4-infrastructure-node",
  defaultLabel: t("インフラノード"),
  hasTechnology: true,
  id: "c4-infrastructure-node",
  label: t("インフラノード"),
  mermaidClassName: "c4InfrastructureNode",
  mermaidStyle: { fill: "#ffffff", stroke: "#444444", text: darkText },
  shape: "process",
  typeLabel: infrastructureNodeTypeLabel,
} as const satisfies FlowchartNodeKindDefinition;

/**
 * システムランドスケープ図では、範囲（会社や部門）の中のシステムを c4System、外のシステムを c4ExternalSystem にする。
 * 種類を選ぶときと凡例の名前だけを、「対象」ではなく範囲の内外で書く。
 */
export const landscapeSystemKind = {
  ...systemKind,
  label: t("ソフトウェアシステム（範囲の中）"),
} as const satisfies FlowchartNodeKindDefinition;

export const landscapeExternalSystemKind = {
  ...externalSystemKind,
  label: t("ソフトウェアシステム（範囲の外）"),
} as const satisfies FlowchartNodeKindDefinition;
