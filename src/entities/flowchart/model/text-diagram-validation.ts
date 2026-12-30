import type { TextDiagram } from "./types";

export function isTextDiagram(value: unknown): value is TextDiagram {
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
  if (value.type === "mindmap") return isObjectRecord(value.mindmapModel);
  return value.type === "state" && hasLists(value.stateModel, ["states", "transitions"]);
}

function hasLists(model: unknown, keys: readonly string[]): boolean {
  return isObjectRecord(model) && keys.every((key) => Array.isArray(model[key]));
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
