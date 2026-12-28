import {
  isFlowchartDiagram,
  isWrittenDocument,
  type WrittenDocument,
} from "../../../entities/flowchart";
import { isSequenceDiagram } from "../../../entities/sequence-diagram";
import type { TextDiagram } from "./text-diagram-types";
import type { StudioFile } from "./types";

export function isStudioFile(value: unknown): value is StudioFile {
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

function isTextDiagram(value: unknown): value is TextDiagram {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    hasModel(value) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

/** 種類に合った中身があるか。 */
function hasModel(value: Record<string, unknown>): boolean {
  if (value.type === "class") return hasLists(value.classModel, ["classes", "relations"]);
  if (value.type === "er") return hasLists(value.erModel, ["entities", "relationships"]);
  return value.type === "state" && hasLists(value.stateModel, ["states", "transitions"]);
}

function hasLists(model: unknown, keys: readonly string[]): boolean {
  return isObjectRecord(model) && keys.every((key) => Array.isArray(model[key]));
}

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
