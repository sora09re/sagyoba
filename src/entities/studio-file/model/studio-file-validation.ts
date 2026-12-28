import { isFlowchartDiagram, isObjectRecord } from "@/entities/flowchart/@x/studio-file";
import { isSequenceDiagram } from "@/entities/sequence/@x/studio-file";
import { isWrittenDocument, type WrittenDocument } from "./written-document";
import { isTextDiagram } from "./text-diagram-validation";
import type { StudioFile } from "./types";

export function isDiagram(value: unknown): value is StudioFile {
  return (
    isFlowchartDiagram(value) ||
    isSequenceDiagram(value) ||
    isTextDiagram(value) ||
    isWritten(value)
  );
}

function isWritten(value: unknown): value is WrittenDocument {
  return (
    isObjectRecord(value) &&
    typeof value.type === "string" &&
    isWrittenDocument({ type: value.type }) &&
    ["createdAt", "id", "text", "title", "updatedAt"].every((key) => typeof value[key] === "string")
  );
}
