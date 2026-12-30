import { t } from "../../../shared/lib/i18n";
import { importStateDatabase } from "./state-diagram-import";
import { importFlowchartDatabase } from "./flowchart-import";
import { importErDatabase } from "./er-diagram-import";
import { importClassDatabase } from "./class-diagram-import";
import { importSequenceDatabase } from "./sequence-diagram-import";
import { importMindmapDatabase } from "./mindmap-import";
import { parseMermaidImport } from "./mermaid-import-parser";
import type { ClassDiagram, StudioFile, TextDiagram } from "./types";

type ParsedMermaid = Awaited<ReturnType<typeof parseMermaidImport>>["parsed"];

/** classDiagram だけを読み込む（HTML に埋め込む図で使う）。ほかの図は理由を添えてエラーにする。 */
export async function importClassMermaid(source: string): Promise<ClassDiagram> {
  const { parsed, code } = await parseMermaidImport(source);
  if (parsed.type === "class" || parsed.type === "classDiagram")
    return importClassDatabase(parsed.db, code);
  throw new Error(t("classDiagram のコードを入力してください。"));
}

export async function importDiagramMermaid(source: string): Promise<StudioFile> {
  const { parsed, code } = await parseMermaidImport(source);
  const textDiagram = importTextDiagram(parsed, code);
  if (textDiagram !== undefined) return textDiagram;
  if (parsed.type === "sequence") return importSequenceDatabase(parsed.db);
  if (parsed.type.startsWith("flowchart")) return importFlowchartDatabase(parsed, code);
  throw new Error(
    t(
      "flowchart / graph / sequenceDiagram / erDiagram / stateDiagram-v2 / classDiagram / mindmap のコードを入力してください。",
    ),
  );
}

function importTextDiagram(parsed: ParsedMermaid, code: string): TextDiagram | undefined {
  if (parsed.type === "er") return importErDatabase(parsed.db);
  if (parsed.type === "state" || parsed.type === "stateDiagram")
    return importStateDatabase(parsed.db);
  if (parsed.type === "class" || parsed.type === "classDiagram")
    return importClassDatabase(parsed.db, code);
  if (parsed.type === "mindmap") return importMindmapDatabase(parsed.db, code);
  return undefined;
}
