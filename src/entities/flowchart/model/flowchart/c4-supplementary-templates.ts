import { t } from "../../../../shared/lib/i18n";
import { createC4Template } from "./c4-templates";

// c4model.com の補助の図（Supplementary diagrams）のひな形。4つの段階のひな形と同じ決まりで作る。

/**
 * システムランドスケープ図（c4model.com の System landscape diagram）。
 * 範囲（会社）の中の人とソフトウェアシステムを、範囲のグループで囲む。範囲の外のシステムは灰色にする。
 * 矢印の技術は、システムコンテキスト図と同じく書かない。
 */
export const c4LandscapeTemplate = createC4Template({
  id: "c4-landscape-template",
  mode: "c4-landscape",
  title: t("システムランドスケープ図: サンプル商店"),
  groups: [{ id: "group_1", label: t("サンプル商店") }],
  nodes: [
    {
      id: "node_1",
      kind: "c4-person",
      label: t("顧客"),
      description: t("Web で商品を注文する人"),
      x: 400,
      y: 0,
    },
    {
      id: "node_2",
      groupId: "group_1",
      kind: "c4-system",
      label: t("注文システム"),
      description: t("Web で注文を受け付けて管理する"),
      x: 400,
      y: 240,
    },
    {
      id: "node_3",
      groupId: "group_1",
      kind: "c4-system",
      label: t("在庫管理システム"),
      description: t("在庫と出荷の指示を管理する"),
      x: 400,
      y: 480,
    },
    {
      id: "node_4",
      groupId: "group_1",
      kind: "c4-person",
      label: t("倉庫担当者"),
      description: t("注文された商品を出荷する社員"),
      x: 40,
      y: 480,
    },
    {
      id: "node_5",
      kind: "c4-external-system",
      label: t("決済サービス"),
      description: t("カード決済を代行する"),
      x: 860,
      y: 240,
    },
  ],
  edges: [
    { from: "node_1", label: t("商品を選んで注文する"), to: "node_2" },
    { from: "node_2", label: t("支払いを依頼する"), to: "node_5" },
    { from: "node_2", label: t("出荷を指示する"), to: "node_3" },
    { from: "node_4", label: t("出荷を記録する"), to: "node_3" },
  ],
});

/**
 * デプロイメント図（c4model.com の Deployment diagram）。1つの環境（本番）で、
 * デプロイメントノードの入れ子の上にコンテナのインスタンスを置き、インフラノードを通り道に置く。
 * 見本の「Amazon Web Services」のように、クラウドの事業者はデプロイメントノードではないグループ（点線の枠）で囲み、
 * 見本の「x4」のように、デプロイメントノードの台数を書く。
 */
export const c4DeploymentTemplate = createC4Template({
  id: "c4-deployment-template",
  mode: "c4-deployment",
  title: t("デプロイメント図: 注文システム - 本番環境"),
  groups: [
    { id: "group_1", label: t("顧客のパソコン"), technology: t("Windows または macOS") },
    { id: "group_2", label: t("Web ブラウザ"), parentGroupId: "group_1", technology: "Chrome" },
    {
      id: "group_3",
      label: "ap-northeast-1",
      parentGroupId: "group_6",
      technology: t("AWS のリージョン"),
    },
    {
      id: "group_4",
      instances: "2",
      label: t("API サーバー"),
      parentGroupId: "group_3",
      technology: "Amazon ECS",
    },
    {
      id: "group_5",
      label: t("データベースサーバー"),
      parentGroupId: "group_3",
      technology: "Amazon RDS",
    },
    { id: "group_6", kind: "group", label: "Amazon Web Services" },
  ],
  nodes: [
    {
      id: "node_1",
      groupId: "group_2",
      kind: "c4-container",
      label: t("Web アプリ"),
      technology: "React",
      description: t("注文画面をブラウザに表示する"),
      x: 40,
      y: 160,
    },
    {
      id: "node_2",
      groupId: "group_3",
      kind: "c4-infrastructure-node",
      label: t("ロードバランサー"),
      technology: "Application Load Balancer",
      description: t("API への要求を振り分ける"),
      x: 420,
      y: 160,
    },
    {
      id: "node_3",
      groupId: "group_4",
      kind: "c4-container",
      label: "API",
      technology: "Node.js",
      description: t("注文を受け付ける"),
      x: 800,
      y: 160,
    },
    {
      id: "node_4",
      groupId: "group_5",
      kind: "c4-database",
      label: t("注文データベース"),
      technology: "PostgreSQL",
      description: t("注文を保存する"),
      x: 800,
      y: 440,
    },
    {
      id: "node_5",
      kind: "c4-external-system",
      label: t("決済サービス"),
      description: t("カード決済を代行する"),
      x: 1240,
      y: 160,
    },
  ],
  edges: [
    { from: "node_1", label: t("注文を送る"), technology: "JSON/HTTPS", to: "node_2" },
    { from: "node_2", label: t("要求を転送する"), technology: "JSON/HTTPS", to: "node_3" },
    { from: "node_3", label: t("注文を読み書きする"), technology: "SQL", to: "node_4" },
    { from: "node_3", label: t("支払いを依頼する"), technology: "HTTPS", to: "node_5" },
  ],
});
