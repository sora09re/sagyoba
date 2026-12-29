import { layoutFlowchart } from "./flowchart-layout";
import { toMermaidId } from "./flowchart-mermaid";
import { readLayoutComments } from "../../../../shared/lib/diagram-core";
import { placeNewNodes } from "./flowchart-new-node-placement";
import type {
  FlowchartDiagram,
  FlowchartEdge,
  FlowchartGroup,
  FlowchartNode,
  FlowchartPosition,
} from "../studio-file/types";

/** ファイルの変更で、図のどこが変わったか。 */
export type FlowchartChanges = {
  readonly added: number;
  readonly changed: number;
  readonly edgeIds: readonly string[];
  readonly groupIds: readonly string[];
  readonly nodeIds: readonly string[];
  readonly removed: number;
};

type MergeInput = {
  readonly code: string;
  readonly current: FlowchartDiagram | undefined;
  readonly imported: FlowchartDiagram;
};

/**
 * ファイルから読んだ図を、今の図に重ねる。
 * 箱の位置は、ファイルの位置の行、今の図の位置の順に使い、どちらにもない新しい箱だけを空いた場所に置く。
 */
export function mergeFlowchartFile({ code, current, imported }: MergeInput): {
  readonly changes: FlowchartChanges;
  readonly diagram: FlowchartDiagram;
} {
  const positions = toUpdatedPositions(
    (current?.nodes ?? []).map((node) => [toMermaidId(node.id), node.position] as const),
    code,
    toMermaidId,
  );
  const placedIds = new Set(
    imported.nodes.filter((node) => positions.has(toMermaidId(node.id))).map((node) => node.id),
  );
  const positioned: FlowchartDiagram = {
    ...imported,
    nodes: imported.nodes.map((node) => ({
      ...node,
      position: positions.get(toMermaidId(node.id)) ?? node.position,
    })),
    edges: keepBends(current?.edges ?? [], keepEdgeIds(current?.edges ?? [], imported.edges), code),
  };
  const diagram =
    placedIds.size === 0 ? layoutFlowchart(positioned) : placeNewNodes(positioned, placedIds);

  return { changes: toChanges(current, diagram), diagram };
}

/**
 * 位置の行が1つもないファイルは、図を丸ごと書き直したものとみなし、手で曲げた形を今の図から引き継ぐ。
 * 位置の行があれば、ファイルに曲げ方の行がない線は、自動の形に戻したものとして扱う。
 */
function keepBends(
  currentEdges: readonly FlowchartEdge[],
  edges: readonly FlowchartEdge[],
  code: string,
): readonly FlowchartEdge[] {
  if (readLayoutComments(code).size > 0) return edges;
  const currentById = new Map(currentEdges.map((edge) => [edge.id, edge]));

  return edges.map((edge) => {
    const current = currentById.get(edge.id);
    return edge.bend !== undefined ||
      current?.bend === undefined ||
      toEdgeEnds(current) !== toEdgeEnds(edge)
      ? edge
      : { ...edge, bend: current.bend };
  });
}

/** 今の位置を、ファイルの位置の行で書き換える。 */
export function toUpdatedPositions(
  currentPositions: readonly (readonly [string, FlowchartPosition])[],
  code: string,
  toKey: (rawId: string) => string = (rawId) => rawId,
): ReadonlyMap<string, FlowchartPosition> {
  const positions = new Map(currentPositions);
  for (const [rawId, position] of readLayoutComments(code)) {
    const key = toKey(rawId);
    // ファイルの位置は整数に丸めてある。丸めて同じなら、画面の箱を動かさない。
    if (!isSameRoundedPosition(positions.get(key), position)) positions.set(key, position);
  }
  return positions;
}

function isSameRoundedPosition(
  left: FlowchartPosition | undefined,
  right: FlowchartPosition,
): boolean {
  return (
    left !== undefined &&
    Math.round(left.x) === Math.round(right.x) &&
    Math.round(left.y) === Math.round(right.y)
  );
}

export function hasFlowchartChanges(changes: FlowchartChanges): boolean {
  return changes.added + changes.changed + changes.removed > 0;
}

/** 同じ2つをつなぐ線は、前と同じ ID にする。選択が外れず、変わっていない線を光らせないで済む。 */
export function keepEdgeIds(
  currentEdges: readonly FlowchartEdge[],
  importedEdges: readonly FlowchartEdge[],
): readonly FlowchartEdge[] {
  const rest = [...currentEdges];
  const takeId = (matches: (edge: FlowchartEdge) => boolean): string | undefined => {
    const index = rest.findIndex((edge) => matches(edge));
    return index === -1 ? undefined : rest.splice(index, 1)[0].id;
  };
  const exactIds = importedEdges.map((edge) =>
    takeId((candidate) => toEdgeContent(candidate) === toEdgeContent(edge)),
  );
  const ids = importedEdges.map(
    (edge, index) =>
      exactIds[index] ?? takeId((candidate) => toEdgeEnds(candidate) === toEdgeEnds(edge)),
  );
  const usedIds = new Set([...currentEdges.map((edge) => edge.id), ...ids]);

  return importedEdges.map((edge, index) => ({
    ...edge,
    id: ids[index] ?? createUnusedEdgeId(usedIds),
  }));
}

function createUnusedEdgeId(usedIds: Set<string | undefined>): string {
  let index = 1;
  while (usedIds.has(`file_edge_${index}`)) index += 1;
  const id = `file_edge_${index}`;
  usedIds.add(id);
  return id;
}

function toEdgeEnds(edge: FlowchartEdge): string {
  return `${toMermaidId(edge.from.id)} ${toMermaidId(edge.to.id)}`;
}

function toEdgeContent(edge: FlowchartEdge): string {
  return JSON.stringify([toEdgeEnds(edge), edge.type, edge.label, edge.technology ?? ""]);
}

/** 線の中身と曲げ方。ID をそろえるときは、曲げ方の違いで別の線とみなさないよう、中身だけを比べる。 */
function toDrawnEdgeContent(edge: FlowchartEdge): string {
  return JSON.stringify([toEdgeContent(edge), edge.bend?.along, edge.bend?.across]);
}

function toNodeContent(node: FlowchartNode): string {
  return JSON.stringify([
    node.label,
    node.shape,
    node.kind ?? "",
    node.color ?? "",
    node.technology ?? "",
    node.description ?? "",
    toMermaidId(node.groupId ?? ""),
    Math.round(node.position.x),
    Math.round(node.position.y),
  ]);
}

function toGroupContent(group: FlowchartGroup): string {
  return JSON.stringify([
    group.label,
    group.kind ?? "",
    group.technology ?? "",
    group.instances ?? "",
    group.direction ?? "",
    toMermaidId(group.parentGroupId ?? ""),
  ]);
}

function toChanges(
  current: FlowchartDiagram | undefined,
  next: FlowchartDiagram,
): FlowchartChanges {
  const nodes = compare(current?.nodes ?? [], next.nodes, toNodeContent);
  const edges = compare(current?.edges ?? [], next.edges, toDrawnEdgeContent);
  const groups = compare(current?.groups ?? [], next.groups ?? [], toGroupContent);

  return {
    added: nodes.added + edges.added + groups.added,
    changed: nodes.changed + edges.changed + groups.changed,
    edgeIds: edges.ids,
    groupIds: groups.ids,
    nodeIds: nodes.ids,
    removed: nodes.removed + edges.removed + groups.removed,
  };
}

function compare<T extends { readonly id: string }>(
  before: readonly T[],
  after: readonly T[],
  toContent: (item: T) => string,
) {
  const beforeContents = new Map(before.map((item) => [toMermaidId(item.id), toContent(item)]));
  const afterIds = new Set(after.map((item) => toMermaidId(item.id)));
  const added = after.filter((item) => !beforeContents.has(toMermaidId(item.id)));
  const changed = after.filter((item) => {
    const content = beforeContents.get(toMermaidId(item.id));
    return content !== undefined && content !== toContent(item);
  });

  return {
    added: added.length,
    changed: changed.length,
    ids: [...added, ...changed].map((item) => item.id),
    removed: before.filter((item) => !afterIds.has(toMermaidId(item.id))).length,
  };
}
