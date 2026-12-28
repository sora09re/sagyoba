import { t } from "../../../shared/lib/i18n";
import { importStateDatabase } from "../../../entities/state-diagram";
import { importFlowchartDatabase } from "../../../entities/flowchart";
import { importErDatabase } from "../../../entities/er-diagram";
import { importClassDatabase } from "../../../entities/class-diagram";
import { importSequenceDatabase } from "../../../entities/sequence-diagram";
import { parseMermaidImport } from "../../../shared/lib/mermaid";
import type { StudioFile } from "./types";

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
