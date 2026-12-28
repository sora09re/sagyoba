import { t } from "../../../shared/lib/i18n";
import {
  getFlowchartGroupNotation,
  type FlowchartGroupNotation,
} from "../model/flowchart-node-kinds";
import type { FlowchartDiagram } from "../model/types";

type GroupFieldLabels = {
  readonly field: string;
  readonly none: string;
};

const groupFieldLabels = {
  boundary: { field: t("境界"), none: t("境界の外") },
  // デプロイメント図の枠は、デプロイメントノードとグループ（点線の枠）のどちらにもなる。
  "deployment-node": { field: t("デプロイメントノード・グループ"), none: t("枠の外") },
  group: { field: t("グループ（範囲）"), none: t("グループの外") },
} as const satisfies Record<FlowchartGroupNotation, GroupFieldLabels>;

/** ノードが入るグループを選ぶ欄の名前。C4 のモードでは、グループが表すもので呼ぶ。 */
export function toGroupFieldLabels(mode: FlowchartDiagram["mode"]): GroupFieldLabels {
  const notation = getFlowchartGroupNotation(mode);

  return notation === undefined
    ? { field: t("グループ"), none: t("グループなし") }
    : groupFieldLabels[notation];
}
