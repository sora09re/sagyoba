import { untitledClassDiagramTitle } from "../../../entities/class-diagram";
import { untitledErDiagramTitle } from "../../../entities/er-diagram";
import {
  untitledDiffTitle,
  untitledFlowchartTitle,
  untitledHtmlTitle,
  untitledMarkdownTitle,
  untitledTableTitle,
} from "../../../entities/flowchart";
import { untitledSequenceDiagramTitle } from "../../../entities/sequence-diagram";
import { untitledStateDiagramTitle } from "../../../entities/state-diagram";
import type { StudioFile } from "./types";

/** タイトルのない Mermaid を読み込んだときに付ける名前。 */
export const untitledImportTitles = {
  class: untitledClassDiagramTitle,
  diff: untitledDiffTitle,
  er: untitledErDiagramTitle,
  flowchart: untitledFlowchartTitle,
  html: untitledHtmlTitle,
  markdown: untitledMarkdownTitle,
  sequence: untitledSequenceDiagramTitle,
  state: untitledStateDiagramTitle,
  table: untitledTableTitle,
} as const satisfies Record<StudioFile["type"], string>;

/** 読み込んだ図に、タイトルが書かれていなかったか。 */
export function isUntitledImport(diagram: Pick<StudioFile, "title" | "type">): boolean {
  return diagram.title === untitledImportTitles[diagram.type];
}
