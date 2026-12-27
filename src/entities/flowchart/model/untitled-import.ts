import { t } from "../../../shared/lib/i18n";
import { untitledClassDiagramTitle } from "../../class-diagram/@x/flowchart";
import { untitledErDiagramTitle } from "../../er-diagram/@x/flowchart";
import { untitledSequenceDiagramTitle } from "../../sequence-diagram/@x/flowchart";
import { untitledStateDiagramTitle } from "../../state-diagram/@x/flowchart";
import type { StudioFile } from "./types";

/** タイトルのない Mermaid を読み込んだときに付ける名前。 */
export const untitledImportTitles = {
  class: untitledClassDiagramTitle,
  diff: t("インポートした差分"),
  er: untitledErDiagramTitle,
  flowchart: t("インポートしたフローチャート"),
  html: t("インポートしたHTML"),
  markdown: t("インポートしたMarkdown"),
  sequence: untitledSequenceDiagramTitle,
  state: untitledStateDiagramTitle,
  table: t("インポートしたテーブル"),
} as const satisfies Record<StudioFile["type"], string>;

/** 読み込んだ図に、タイトルが書かれていなかったか。 */
export function isUntitledImport(diagram: Pick<StudioFile, "title" | "type">): boolean {
  return diagram.title === untitledImportTitles[diagram.type];
}
