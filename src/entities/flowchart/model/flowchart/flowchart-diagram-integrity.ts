import type { FlowchartDiagram } from "../studio-file/types";

export type FlowchartElementKind = "edges" | "groups" | "nodes";

/**
 * 図の中の参照が壊れていないかを調べ、見つかった問題を文で返す。問題がなければ空の配列を返す。
 * - ID が重複していない。
 * - ノードの groupId とグループの parentGroupId は、存在するグループを指す。
 * - グループの親子に循環がない。
 * - 矢印の両端は、存在するノードかグループを指す。
 */
export function findFlowchartIntegrityViolations(diagram: FlowchartDiagram): string[] {
  const groups = diagram.groups ?? [];
  const nodeIds = new Set(diagram.nodes.map((node) => node.id));
  const groupIds = new Set(groups.map((group) => group.id));

  return [
    ...findDuplicateIds("node", diagram.nodes),
    ...findDuplicateIds("group", groups),
    ...findDuplicateIds("edge", diagram.edges),
    ...diagram.nodes.flatMap((node) =>
      node.groupId === undefined || groupIds.has(node.groupId)
        ? []
        : [`node ${node.id} points to missing group ${node.groupId}`],
    ),
    ...diagram.edges.flatMap((edge) =>
      (["from", "to"] as const).flatMap((side) => {
        const endpoint = edge[side];
        const ids = endpoint.type === "node" ? nodeIds : groupIds;
        return ids.has(endpoint.id)
          ? []
          : [`edge ${edge.id} ${side} points to missing ${endpoint.type} ${endpoint.id}`];
      }),
    ),
    ...findGroupParentViolations(diagram),
  ];
}

/**
 * 前の図から次の図への変化で、消えた要素が戻っていないかを調べる。
 * ID は空いている番号を使い回すため、ID だけでは判断しない。新しく現れた要素に、
 * 前からある矢印・ノード・グループの参照がつながっていたら、消えたものが戻ったとみなす。
 * `creatableKinds` には、その操作で新しく作ってよい要素の種類を渡す。
 */
export function findResurrectedElements(
  before: FlowchartDiagram,
  after: FlowchartDiagram,
  creatableKinds: readonly FlowchartElementKind[],
): string[] {
  const added = toAddedIds(before, after);
  const addedEndpointIds = new Set([...added.nodes, ...added.groups]);
  const unexpected = (["edges", "groups", "nodes"] as const).flatMap((kind) =>
    added[kind].size === 0 || creatableKinds.includes(kind)
      ? []
      : [`${kind} appeared without being created: ${[...added[kind]].join(", ")}`],
  );
  const staleEdges = after.edges.flatMap((edge) =>
    !added.edges.has(edge.id) &&
    (["from", "to"] as const).some((side) => addedEndpointIds.has(edge[side].id))
      ? [`existing edge ${edge.id} is connected to a new element`]
      : [],
  );
  const staleGroups = (after.groups ?? []).flatMap((group) =>
    !added.groups.has(group.id) && added.groups.has(group.parentGroupId ?? "")
      ? [`existing group ${group.id} is inside a new group`]
      : [],
  );

  return [...unexpected, ...staleEdges, ...staleGroups];
}

function toAddedIdSet(
  left: readonly { readonly id: string }[],
  right: readonly { readonly id: string }[],
): Set<string> {
  const leftIds = new Set(left.map((element) => element.id));
  return new Set(right.flatMap((element) => (leftIds.has(element.id) ? [] : [element.id])));
}

function toAddedIds(before: FlowchartDiagram, after: FlowchartDiagram) {
  return {
    edges: toAddedIdSet(before.edges, after.edges),
    groups: toAddedIdSet(before.groups ?? [], after.groups ?? []),
    nodes: toAddedIdSet(before.nodes, after.nodes),
  };
}

function findDuplicateIds(label: string, elements: readonly { readonly id: string }[]): string[] {
  const seen = new Set<string>();

  return elements.flatMap((element) => {
    if (!seen.has(element.id)) {
      seen.add(element.id);
      return [];
    }

    return [`duplicate ${label} id ${element.id}`];
  });
}

function findGroupParentViolations(diagram: FlowchartDiagram): string[] {
  const groups = diagram.groups ?? [];
  const parentById = new Map(groups.map((group) => [group.id, group.parentGroupId]));

  return groups.flatMap((group) => {
    if (group.parentGroupId !== undefined && !parentById.has(group.parentGroupId)) {
      return [`group ${group.id} points to missing parent ${group.parentGroupId}`];
    }

    const seen = new Set<string>();
    let current: string | undefined = group.id;

    while (current !== undefined) {
      if (seen.has(current)) return [`group ${group.id} has a parent cycle`];
      seen.add(current);
      current = parentById.get(current);
    }

    return [];
  });
}
