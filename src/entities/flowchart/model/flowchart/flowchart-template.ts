import { t } from "../../../../shared/lib/i18n";
import type { FlowchartDiagram } from "../studio-file/types";

export const blankFlowchartTemplate: FlowchartDiagram = {
  id: "blank-flowchart-template",
  mode: "standard",
  title: t("フローチャート"),
  type: "flowchart",
  direction: "TB",
  nodes: [],
  edges: [],
  createdAt: "2026-07-05T00:00:00.000Z",
  updatedAt: "2026-07-05T00:00:00.000Z",
};
