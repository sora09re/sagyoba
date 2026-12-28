import { createFlowchartDiagramFromTemplate } from "@/entities/flowchart/@x/studio-file";
import { renameDiffDocument } from "@/entities/diff-document/@x/studio-file";
import { toFileKind } from "./file-kind";
import { renameHtmlDocument } from "@/entities/html-document/@x/studio-file";
import {
  createMarkdownFromTemplate,
  renameMarkdownDocument,
  retitleMarkdownCopy,
} from "@/entities/markdown/@x/studio-file";
import { createTableFromTemplate } from "@/entities/table/@x/studio-file";
import type { StudioFile, StudioFileSummary, TextDiagram } from "./types";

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

export function renameDiagram<TDiagram extends StudioFile>(
  diagram: TDiagram,
  title: string,
): TDiagram {
  return {
    ...diagram,
    title,
  };
}

export function retitleStudioFile(diagram: StudioFile, title: string): StudioFile {
  if (diagram.type === "diff") return renameDiffDocument(diagram, title);
  if (diagram.type === "html") return renameHtmlDocument(diagram, title);
  return diagram.type === "markdown"
    ? renameMarkdownDocument(diagram, title)
    : renameDiagram(diagram, title);
}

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
