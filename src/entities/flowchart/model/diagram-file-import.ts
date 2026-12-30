import { readFlowchartModeComment } from "./c4-mermaid-import";
import { importDiagramMermaid } from "./diagram-import";
import { importDiffDocument } from "./diff-document";
import { importHtmlDocument } from "./html-document";
import { importMarkdownDocument } from "./markdown-document";
import { importTableDocument } from "./table-document";
import { frontmatterPattern } from "./flowchart-file-text";
import { blankFlowchartTemplate } from "./flowchart-template";
import { readMermaidTitle, toMermaidCode } from "./mermaid-import-parser";
import type { StudioFile, FlowchartDirection } from "./types";
import { untitledImportTitles } from "./untitled-import";

const blankHeaderPattern =
  /^(?:(?<flowchart>flowchart|graph)(?:\s+(?<direction>TB|TD|LR|RL|BT))?|(?<sequence>sequenceDiagram)|(?<class>classDiagram)(?:-v2)?|(?<er>erDiagram)|(?<state>stateDiagram)(?:-v2)?|(?<mindmap>mindmap))\s*;?$/u;

/**
 * 同期するファイルを図にする。まだ何も置いていない図（図の種類の行だけ）も、空の図として読む。
 * 画面で作ったばかりの図や、中身をすべて消した図が、読めないファイルにならないようにする。
 */
export function importDiagramFile(text: string, name: string): Promise<StudioFile> {
  if (name.endsWith(".md")) return Promise.resolve(importMarkdownDocument(text));
  if (name.endsWith(".html")) return Promise.resolve(importHtmlDocument(text));
  if (name.endsWith(".diff")) return Promise.resolve(importDiffDocument(text));
  if (name.endsWith(".tsv")) return Promise.resolve(importTableDocument(text));
  const blank = toBlankDiagram(toMermaidCode(text));
  return blank === undefined ? importDiagramMermaid(text) : Promise.resolve(blank);
}

const noBlankDiagram: StudioFile | undefined = undefined;

function toBlankDiagram(code: string): StudioFile | undefined {
  const statements = code
    .replace(frontmatterPattern, "")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("%%"));
  const groups =
    statements.length === 1 ? blankHeaderPattern.exec(statements[0])?.groups : undefined;
  if (groups === undefined) return noBlankDiagram;
  const now = new Date().toISOString();
  const identity = { createdAt: now, id: crypto.randomUUID(), updatedAt: now };
  const toTitle = (type: StudioFile["type"]) =>
    readMermaidTitle(code) ?? untitledImportTitles[type];

  if (groups.flowchart !== undefined) {
    return {
      ...blankFlowchartTemplate,
      ...identity,
      direction: toDirection(groups.direction),
      mode: readFlowchartModeComment(code) ?? "standard",
      title: toTitle("flowchart"),
    };
  }
  if (groups.sequence !== undefined) {
    return {
      ...identity,
      messages: [],
      participants: [],
      title: toTitle("sequence"),
      type: "sequence",
    };
  }
  return toBlankTextDiagram(groups, identity, toTitle);
}

function toBlankTextDiagram(
  groups: Readonly<Record<string, string | undefined>>,
  base: Pick<StudioFile, "createdAt" | "id" | "updatedAt">,
  toTitle: (type: StudioFile["type"]) => string,
): StudioFile {
  if (groups.class !== undefined) {
    const classModel = { classes: [], relations: [] };
    return { ...base, classModel, title: toTitle("class"), type: "class" };
  }
  if (groups.er !== undefined) {
    const erModel = { entities: [], relationships: [] };
    return { ...base, erModel, title: toTitle("er"), type: "er" };
  }
  if (groups.mindmap !== undefined) {
    return { ...base, mindmapModel: {}, title: toTitle("mindmap"), type: "mindmap" };
  }
  const stateModel = { states: [], transitions: [] };
  return { ...base, stateModel, title: toTitle("state"), type: "state" };
}

function toDirection(direction: string | undefined): FlowchartDirection {
  return direction === "LR" || direction === "RL" || direction === "BT" ? direction : "TB";
}
