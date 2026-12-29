import { t } from "../../../../shared/lib/i18n";
import { importStateDatabase } from "../state-diagram/state-diagram-import";
import { importFlowchartDatabase } from "../flowchart/flowchart-import";
import { importErDatabase } from "../er-diagram/er-diagram-import";
import { importClassDatabase } from "../class-diagram/class-diagram-import";
import { importSequenceDatabase } from "../sequence/sequence-diagram-import";
import { parseMermaidImport } from "../../../../shared/lib/diagram-core";
import type { ClassDiagram, StudioFile } from "./types";

/** classDiagram だけを読み込む（HTML に埋め込む図で使う）。ほかの図は理由を添えてエラーにする。 */
export async function importClassMermaid(source: string): Promise<ClassDiagram> {
  const { parsed, code } = await parseMermaidImport(source);
  if (parsed.type === "class" || parsed.type === "classDiagram")
    return importClassDatabase(parsed.db, code);
  throw new Error(t("classDiagram のコードを入力してください。"));
}

export async function importDiagramMermaid(source: string): Promise<StudioFile> {
  const { parsed, code } = await parseMermaidImport(source);
  if (parsed.type === "er") return importErDatabase(parsed.db);
  if (parsed.type === "state" || parsed.type === "stateDiagram")
    return importStateDatabase(parsed.db);
  if (parsed.type === "class" || parsed.type === "classDiagram")
    return importClassDatabase(parsed.db, code);
  if (parsed.type === "sequence") return importSequenceDatabase(parsed.db);
  if (parsed.type.startsWith("flowchart")) return importFlowchartDatabase(parsed, code);
  throw new Error(
    t(
      "flowchart / graph / sequenceDiagram / erDiagram / stateDiagram-v2 / classDiagram のコードを入力してください。",
    ),
  );
}
