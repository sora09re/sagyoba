import { isEdgeType } from "./flowchart-edge-types";
import { isFlowchartMode, isFlowchartNodeKind } from "./flowchart-node-kinds";
import { resolveFlowchartNodeColor } from "./flowchart-node-colors";
import { isNodeShape } from "./flowchart-shapes";
import { isSequenceDiagram } from "../sequence/sequence-diagram-validation";
import { isTextDiagram } from "../studio-file/text-diagram-validation";
import { isWrittenDocument, type WrittenDocument } from "../document/markdown-types";
import type { StudioFile, FlowchartDiagram } from "../studio-file/types";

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

function isFlowchartDiagram(value: unknown): value is FlowchartDiagram {
  if (!isObjectRecord(value)) {
    return false;
  }

  return hasDiagramScalars(value) && hasDiagramCollections(value);
}

function hasDiagramScalars(value: Record<string, unknown>): boolean {
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    value.type === "flowchart" &&
    isFlowchartDirection(value.direction) &&
    (value.mode === undefined || isFlowchartMode(value.mode)) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function hasDiagramCollections(value: Record<string, unknown>): boolean {
  if (
    !Array.isArray(value.nodes) ||
    !Array.isArray(value.edges) ||
    !isFlowchartGroups(value.groups) ||
    !value.nodes.every((node) => isFlowchartNode(node)) ||
    !value.edges.every((edge) => isFlowchartEdge(edge))
  ) {
    return false;
  }

  return hasValidDiagramReferences({
    edges: value.edges,
    groups: value.groups ?? [],
    nodes: value.nodes,
  });
}

function isFlowchartNode(value: unknown): value is FlowchartDiagram["nodes"][number] {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    isNodeShape(value.shape) &&
    typeof value.order === "number" &&
    isFlowchartPosition(value.position) &&
    hasOptionalNodeFields(value)
  );
}

/** なくてもよい項目（グループ、種類、色、C4 の説明と技術）。あるなら正しい形かを確かめる。 */
function hasOptionalNodeFields(value: Record<string, unknown>): boolean {
  return (
    isOptionalString(value.groupId) &&
    isOptionalNodeKind(value.kind) &&
    (value.color === undefined || resolveFlowchartNodeColor(value.color) !== undefined) &&
    isOptionalString(value.description) &&
    isOptionalString(value.technology)
  );
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isOptionalNodeKind(value: unknown): boolean {
  return value === undefined || isFlowchartNodeKind(value);
}

function isFlowchartGroups(value: unknown): value is NonNullable<FlowchartDiagram["groups"]> {
  if (value === undefined) {
    return true;
  }

  return Array.isArray(value) && value.every((group) => isFlowchartGroup(group));
}

function isFlowchartGroup(
  value: unknown,
): value is NonNullable<FlowchartDiagram["groups"]>[number] {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    (value.direction === undefined || isFlowchartDirection(value.direction)) &&
    typeof value.order === "number" &&
    isOptionalString(value.parentGroupId) &&
    hasOptionalDeploymentGroupFields(value)
  );
}

/** なくてもよい、デプロイメント図の枠の項目（グループの印、技術、台数）。あるなら正しい形かを確かめる。 */
function hasOptionalDeploymentGroupFields(value: Record<string, unknown>): boolean {
  return (
    (value.kind === undefined || value.kind === "group") &&
    isOptionalString(value.technology) &&
    isOptionalString(value.instances)
  );
}

function isFlowchartEdge(value: unknown): value is FlowchartDiagram["edges"][number] {
  if (!isObjectRecord(value)) {
    return false;
  }

  return hasEdgeScalars(value) && hasEdgeEndpoints(value);
}

function hasEdgeScalars(value: Record<string, unknown>): boolean {
  return (
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    isOptionalString(value.technology) &&
    (value.bend === undefined || isEdgeBend(value.bend)) &&
    isEdgeType(value.type) &&
    typeof value.order === "number"
  );
}

function isEdgeBend(value: unknown): boolean {
  return isObjectRecord(value) && Number.isFinite(value.along) && Number.isFinite(value.across);
}

function hasEdgeEndpoints(value: Record<string, unknown>): boolean {
  return isFlowchartEdgeEndpoint(value.from) && isFlowchartEdgeEndpoint(value.to);
}

function isFlowchartEdgeEndpoint(
  value: unknown,
): value is FlowchartDiagram["edges"][number]["from"] {
  if (!isObjectRecord(value)) {
    return false;
  }

  return typeof value.id === "string" && (value.type === "node" || value.type === "group");
}

function hasValidDiagramReferences(input: {
  readonly edges: readonly FlowchartDiagram["edges"][number][];
  readonly groups: readonly NonNullable<FlowchartDiagram["groups"]>[number][];
  readonly nodes: readonly FlowchartDiagram["nodes"][number][];
}): boolean {
  const nodeIds = input.nodes.map((node) => node.id);
  const groupIds = input.groups.map((group) => group.id);

  return (
    hasUniqueValues([...nodeIds, ...groupIds]) &&
    hasUniqueValues(input.edges.map((edge) => edge.id)) &&
    hasValidGroupParents(input.groups) &&
    input.nodes.every((node) => node.groupId === undefined || groupIds.includes(node.groupId)) &&
    input.edges.every((edge) =>
      [edge.from, edge.to].every(({ id, type }) =>
        (type === "node" ? nodeIds : groupIds).includes(id),
      ),
    )
  );
}

function hasValidGroupParents(
  groups: readonly NonNullable<FlowchartDiagram["groups"]>[number][],
): boolean {
  const groupIds = new Set(groups.map((group) => group.id));

  return groups.every(
    (group) =>
      group.parentGroupId === undefined ||
      (group.parentGroupId !== group.id &&
        groupIds.has(group.parentGroupId) &&
        !hasGroupParentCycle(groups, group.id, group.parentGroupId)),
  );
}

function hasGroupParentCycle(
  groups: readonly NonNullable<FlowchartDiagram["groups"]>[number][],
  groupId: string,
  parentGroupId: string,
): boolean {
  const parentGroup = groups.find((group) => group.id === parentGroupId);

  if (parentGroup?.parentGroupId === undefined) {
    return false;
  }

  return (
    parentGroup.parentGroupId === groupId ||
    hasGroupParentCycle(groups, groupId, parentGroup.parentGroupId)
  );
}

function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function isFlowchartPosition(value: unknown): boolean {
  if (!isObjectRecord(value)) {
    return false;
  }

  return typeof value.x === "number" && typeof value.y === "number";
}

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFlowchartDirection(value: unknown): boolean {
  return value === "TB" || value === "LR" || value === "BT" || value === "RL";
}
