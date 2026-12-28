import {
  createFlowchartDiagramFromTemplate,
  createMarkdownFromTemplate,
  createTableFromTemplate,
  renameDiffDocument,
  renameHtmlDocument,
  renameMarkdownDocument,
  retitleMarkdownCopy,
} from "../../../entities/flowchart";
import { toFileKind } from "./file-kind";
import type { TextDiagram } from "./text-diagram-types";
import type { StudioFile, StudioFileSummary } from "./types";

export function createStudioFileFromTemplate(
  template: StudioFile,
  input: { readonly id: string; readonly title: string; readonly now: string },
): StudioFile {
  if (template.type === "markdown") return createMarkdownFromTemplate(template, input);
  if (template.type === "table") return createTableFromTemplate(template, input);

  if (template.type === "diff" || template.type === "html") {
    return { ...template, createdAt: input.now, id: input.id, updatedAt: input.now };
  }

  if (template.type === "sequence") {
    return {
      ...template,
      id: input.id,
      title: input.title,
      participants: template.participants.map((participant) => ({ ...participant })),
      messages: template.messages.map((message) => ({ ...message })),
      extensions: template.extensions?.map((extension) => ({ ...extension })),
      createdAt: input.now,
      updatedAt: input.now,
    };
  }

  if (template.type !== "flowchart") {
    return createTextDiagramFromTemplate(template, input);
  }

  return createFlowchartDiagramFromTemplate(template, input);
}

export function toStudioFileSummary(diagram: StudioFile): StudioFileSummary {
  return {
    id: diagram.id,
    kind: toFileKind(diagram),
    title: diagram.title,
    updatedAt: diagram.updatedAt,
  };
}

export function withUpdatedAt<TDiagram extends StudioFile>(
  diagram: TDiagram,
  updatedAt: string,
): TDiagram {
  return {
    ...diagram,
    updatedAt,
  };
}

function renameDiagram<TDiagram extends StudioFile>(diagram: TDiagram, title: string): TDiagram {
  return {
    ...diagram,
    title,
  };
}

/** 名前を変える。ノートと HTML と差分の名前は文の中にあるので、文も変わる。 */
export function retitleStudioFile(diagram: StudioFile, title: string): StudioFile {
  if (diagram.type === "diff") return renameDiffDocument(diagram, title);
  if (diagram.type === "html") return renameHtmlDocument(diagram, title);
  return diagram.type === "markdown"
    ? renameMarkdownDocument(diagram, title)
    : renameDiagram(diagram, title);
}

/** 複製したファイルに名前を付ける。HTML と差分は、中の名前も含めてそのまま写す。 */
export function retitleFileCopy(file: StudioFile, title: string): StudioFile {
  if (file.type === "diff" || file.type === "html") return file;
  return file.type === "markdown" ? retitleMarkdownCopy(file, title) : renameDiagram(file, title);
}

function createTextDiagramFromTemplate(
  template: TextDiagram,
  input: { readonly id: string; readonly title: string; readonly now: string },
): TextDiagram {
  return {
    ...template,
    id: input.id,
    title: input.title,
    createdAt: input.now,
    updatedAt: input.now,
  };
}
