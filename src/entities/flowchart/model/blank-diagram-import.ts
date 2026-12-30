import { readFlowchartModeComment } from "./c4-mermaid-import";
import { frontmatterPattern } from "./flowchart-file-text";
import { blankFlowchartTemplate } from "./flowchart-template";
import { readMermaidTitle } from "./mermaid-import-parser";
import { readMindmapArrangement } from "./mindmap-arrangement";
import type { StudioFile, FlowchartDirection } from "./types";
import { untitledImportTitles } from "./untitled-import";

const blankHeaderPattern =
  /^(?:(?<flowchart>flowchart|graph)(?:\s+(?<direction>TB|TD|LR|RL|BT))?|(?<sequence>sequenceDiagram)|(?<class>classDiagram)(?:-v2)?|(?<er>erDiagram)|(?<state>stateDiagram)(?:-v2)?|(?<mindmap>mindmap))\s*;?$/u;

const noBlankDiagram: StudioFile | undefined = undefined;

export function toBlankDiagram(code: string): StudioFile | undefined {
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
  if (groups.mindmap !== undefined) {
    return {
      ...identity,
      mindmapModel: readMindmapArrangement(code),
      title: toTitle("mindmap"),
      type: "mindmap",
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
  const stateModel = { states: [], transitions: [] };
  return { ...base, stateModel, title: toTitle("state"), type: "state" };
}

function toDirection(direction: string | undefined): FlowchartDirection {
  return direction === "LR" || direction === "RL" || direction === "BT" ? direction : "TB";
}
