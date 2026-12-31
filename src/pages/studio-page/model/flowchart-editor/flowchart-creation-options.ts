import { t } from "../../../../shared/lib/i18n";
import type { FileKind, StudioFile } from "../../../../entities/flowchart";
import type { PullRequest } from "./pull-request-url";
import {
  blankFlowchartTemplate,
  c4ComponentTemplate,
  c4ContainerTemplate,
  c4ContextTemplate,
  c4DeploymentTemplate,
  c4LandscapeTemplate,
  chatTemplate,
  classDiagramTemplate,
  dfdTemplate,
  erDiagramTemplate,
  generateDiagramMermaid,
  kanbanTemplate,
  markdownTemplate,
  scrapTemplate,
  sequenceDiagramTemplate,
  stateDiagramTemplate,
  tableTemplate,
} from "../../../../entities/flowchart";

export type FlowchartCreationInput = {
  /** 差分を見たい PR。「PR の差分」を選んだときだけ渡す。 */
  readonly pullRequest?: PullRequest | undefined;
  readonly templateId: string;
  readonly title: string;
};

type FlowchartCreationOption = {
  readonly defaultTitle: string;
  readonly id: string;
  /** 選ぶ前に見せる見本。図なら Mermaid、ノートなら Markdown。 */
  readonly sample: string;
  /** 見本の種類。作るファイルと違うときだけ書く。 */
  readonly sampleKind?: FileKind;
  readonly template: StudioFile;
  readonly title: string;
};

/** 空のフローチャートから始めるので、見本だけを別に持つ。 */
const flowchartSample = t(
  "flowchart TB\n  start([開始]) --> check{在庫はある？}\n  check -->|はい| ship[発送する]\n  check -->|いいえ| order[取り寄せる]\n  order --> ship",
);

const markdownSample = t(
  "# 注文の流れ\n\n在庫があれば、その日に**発送**します。\n\n- [x] 在庫を確かめる\n- [ ] 取り寄せの日数を決める\n\n```mermaid\nflowchart LR\n  check{在庫} --> ship[発送する]\n```\n",
);

const kanbanSample = t(
  "# カンバン\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n- [ ] 取り寄せの日数を決める\n- [ ] 送料を見直す\n\n## 作業中\n\n- [ ] 在庫を確かめる\n\n## 完了\n\n- [x] 注文の流れを図にする\n",
);

const scrapSample = t(
  "# スクラップ\n\n<!-- sagyoba-mode: scrap -->\n\n## 2026-01-10 10:20\n\n箱の取り寄せに3日かかった。\n\n## 2026-01-13 16:45\n\n在庫が残り10個になったら注文する。\n",
);

const tableSample = t(
  "作業\t状態\t担当\n在庫を確かめる\t作業中\t田中\n送料を見直す\t未着手\t\n箱を注文する\t完了\t佐藤\n棚を片付ける\t未着手\t田中\n",
);

const diffSample = `diff --git a/order.ts b/order.ts
--- a/order.ts
+++ b/order.ts
@@ -1,3 +1,4 @@
 function ship(order) {
-  send(order);
+  if (order.stock > 0) send(order);
+  else backorder(order);
 }
`;

/** 「PR の差分」の ID。差分は AI が作るので、これだけは PR の URL を聞く。 */
export const pullRequestOptionId = "pull-request-diff";

/** 「新規作成」に並べる順。先頭のものが、はじめから選ばれている。C4 の図の名前は、公式（c4model.com）の図の名前に合わせる。 */
export const flowchartCreationOptions: readonly FlowchartCreationOption[] = [
  {
    defaultTitle: chatTemplate.title,
    id: "chat",
    sample: chatTemplate.text,
    template: chatTemplate,
    title: t("AI との会話"),
  },
  {
    defaultTitle: t("ノート"),
    id: "markdown",
    sample: markdownSample,
    template: markdownTemplate,
    title: t("ノート（Markdown）"),
  },
  {
    defaultTitle: scrapTemplate.title,
    id: "scrap",
    sample: scrapSample,
    template: scrapTemplate,
    title: t("スクラップ"),
  },
  {
    defaultTitle: kanbanTemplate.title,
    id: "kanban",
    sample: kanbanSample,
    template: kanbanTemplate,
    title: t("カンバン"),
  },
  {
    defaultTitle: tableTemplate.title,
    id: "table",
    sample: tableSample,
    template: tableTemplate,
    title: t("テーブル"),
  },
  {
    defaultTitle: t("PR の差分"),
    id: pullRequestOptionId,
    sample: diffSample,
    sampleKind: "diff",
    template: chatTemplate,
    title: t("PR の差分"),
  },
  {
    defaultTitle: t("フローチャート"),
    id: "blank-flowchart",
    sample: flowchartSample,
    template: blankFlowchartTemplate,
    title: t("フローチャート"),
  },
  toOption("sequence-diagram", t("シーケンス図"), sequenceDiagramTemplate, t("シーケンス図")),
  toOption("class-diagram", t("クラス図"), classDiagramTemplate, t("クラス図")),
  toOption("er-diagram", t("ER 図"), erDiagramTemplate, t("ER 図")),
  toOption("state-diagram", t("状態遷移図"), stateDiagramTemplate, t("状態遷移図")),
  toOption("dfd", t("DFD（データフロー図）"), dfdTemplate),
  toOption("c4-landscape", t("C4 システムランドスケープ"), c4LandscapeTemplate),
  toOption("c4-context", t("C4 システムコンテキスト"), c4ContextTemplate),
  toOption("c4-container", t("C4 コンテナ"), c4ContainerTemplate),
  toOption("c4-component", t("C4 コンポーネント"), c4ComponentTemplate),
  toOption("c4-deployment", t("C4 デプロイメント"), c4DeploymentTemplate),
];

function toOption(
  id: string,
  title: string,
  template: StudioFile,
  defaultTitle = template.title,
): FlowchartCreationOption {
  // 図の中の題名は、選択肢の名前と重なるので、見本には出さない。
  const sample = generateDiagramMermaid(template).replace(/^---\n[\s\S]*?\n---\n/u, "");
  return { defaultTitle, id, sample, template, title };
}

export function resolveFlowchartCreationOption(templateId: string): FlowchartCreationOption {
  return (
    flowchartCreationOptions.find((option) => option.id === templateId) ??
    flowchartCreationOptions[0]
  );
}
