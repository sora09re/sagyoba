import { t } from "@/shared/lib/i18n";
import { importStateDatabase } from "@/entities/state-diagram/@x/studio-file";
import { importFlowchartDatabase } from "@/entities/flowchart/@x/studio-file";
import { importErDatabase } from "@/entities/er-diagram/@x/studio-file";
import { importClassDatabase } from "@/entities/class-diagram/@x/studio-file";
import { importSequenceDatabase } from "@/entities/sequence/@x/studio-file";
import { parseMermaidImport } from "@/shared/lib/mermaid";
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
