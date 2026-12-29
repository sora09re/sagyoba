import { t } from "../../../../shared/lib/i18n";
import { createAvailableId } from "../../../../shared/lib/diagram-core";
import { toMermaidElementIds } from "./flowchart-mermaid";
import { canFlowchartModeHaveGroups } from "./flowchart-node-kinds";
import type { FlowchartDiagram, FlowchartDirection, FlowchartGroup } from "../studio-file/types";

const newGroupLabel = t("新しいグループ");

/**
 * 選んだノードを新しいグループへまとめる。
 * 新しいグループの親は、選んだノードが属するグループに共通する最も内側のグループにする。
 * すべて同じグループのノードなら、そのグループの子グループになる。
 */
export function groupNodes(
  diagram: FlowchartDiagram,
  input: { readonly nodeIds: readonly string[] },
): FlowchartDiagram {
  const nodeIdSet = new Set(input.nodeIds);
  const targetNodes = diagram.nodes.filter((node) => nodeIdSet.has(node.id));

  if (targetNodes.length === 0 || !canFlowchartModeHaveGroups(diagram.mode)) {
    return diagram;
  }

  const groups = diagram.groups ?? [];
  const groupId = createAvailableId("group", toMermaidElementIds(diagram));
  const parentGroupId = findCommonParentGroupId(
    groups,
    targetNodes.map((node) => node.groupId),
  );

  return {
    ...diagram,
    groups: [
      ...groups,
      {
        id: groupId,
        label: newGroupLabel,
        order: getNextGroupOrder(groups),
        ...(parentGroupId === undefined ? {} : { parentGroupId }),
      },
    ],
    nodes: diagram.nodes.map((node) => (nodeIdSet.has(node.id) ? { ...node, groupId } : node)),
  };
}

export function findCommonParentGroupId(
  groups: readonly FlowchartGroup[],
  groupIds: readonly (string | undefined)[],
): string | undefined {
  const [firstChain, ...otherChains] = groupIds.map((groupId) =>
    toGroupAncestorChain(groups, groupId),
  );

  return firstChain?.find((groupId) => otherChains.every((chain) => chain.includes(groupId)));
}

export function toGroupAncestorChain(
  groups: readonly FlowchartGroup[],
  groupId: string | undefined,
): string[] {
  const chain: string[] = [];
  let currentGroup = groups.find((group) => group.id === groupId);

  while (currentGroup !== undefined && !chain.includes(currentGroup.id)) {
    chain.push(currentGroup.id);
    const parentGroupId = currentGroup.parentGroupId;
    currentGroup = groups.find((group) => group.id === parentGroupId);
  }

  return chain;
}

export function renameGroup(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string; readonly label: string },
): FlowchartDiagram {
  return updateGroup(diagram, input.groupId, (group) => ({ ...group, label: input.label }));
}

export function changeGroupDirection(
  diagram: FlowchartDiagram,
  input: { readonly direction?: FlowchartDirection; readonly groupId: string },
): FlowchartDiagram {
  return updateGroup(diagram, input.groupId, (group) => ({
    ...group,
    direction: input.direction,
  }));
}

export function assignGroupToGroup(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string; readonly parentGroupId?: string },
): FlowchartDiagram {
  if (!canAssignGroupToParent(diagram, input.groupId, input.parentGroupId)) {
    return diagram;
  }

  return updateGroup(diagram, input.groupId, (group) =>
    withParentGroup(group, input.parentGroupId),
  );
}

/**
 * グループを解除する。中のノードと子グループは1つ上の階層（親グループかルート）へ戻す。
 * グループ自体につないだ矢印は、つなぎ先がなくなるため消す。
 */
export function ungroup(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string },
): FlowchartDiagram {
  const groups = diagram.groups ?? [];
  const group = groups.find((candidate) => candidate.id === input.groupId);

  if (group === undefined) {
    return diagram;
  }

  const parentGroupId = group.parentGroupId;

  return {
    ...diagram,
    edges: diagram.edges.filter((edge) => !isEdgeConnectedToGroup(edge, input.groupId)),
    groups: groups
      .filter((candidate) => candidate.id !== input.groupId)
      .map((candidate) =>
        candidate.parentGroupId === input.groupId
          ? withParentGroup(candidate, parentGroupId)
          : candidate,
      ),
    nodes: diagram.nodes.map((node) =>
      node.groupId === input.groupId ? { ...node, groupId: parentGroupId } : node,
    ),
  };
}

/**
 * グループを中身ごと削除する。中のノード、子孫のグループ、それらにつないだ矢印も消す。
 */
export function deleteGroup(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string },
): FlowchartDiagram {
  const groups = diagram.groups ?? [];

  if (!hasGroup(diagram, input.groupId)) {
    return diagram;
  }

  const removedGroupIdSet = new Set(
    groups
      .filter(
        (group) => group.id === input.groupId || isDescendantGroup(groups, group.id, input.groupId),
      )
      .map((group) => group.id),
  );
  const removedNodeIdSet = new Set(
    diagram.nodes
      .filter((node) => node.groupId !== undefined && removedGroupIdSet.has(node.groupId))
      .map((node) => node.id),
  );
  const isRemovedEndpoint = (endpoint: { readonly id: string; readonly type: string }) =>
    endpoint.type === "group"
      ? removedGroupIdSet.has(endpoint.id)
      : removedNodeIdSet.has(endpoint.id);

  return {
    ...diagram,
    edges: diagram.edges.filter(
      (edge) => !isRemovedEndpoint(edge.from) && !isRemovedEndpoint(edge.to),
    ),
    groups: groups.filter((group) => !removedGroupIdSet.has(group.id)),
    nodes: diagram.nodes.filter((node) => !removedNodeIdSet.has(node.id)),
  };
}

function withParentGroup(group: FlowchartGroup, parentGroupId: string | undefined): FlowchartGroup {
  return {
    ...toGroupWithoutParent(group),
    ...(parentGroupId === undefined ? {} : { parentGroupId }),
  };
}

function toGroupWithoutParent(group: FlowchartGroup): FlowchartGroup {
  const { parentGroupId: _parentGroupId, ...groupWithoutParent } = group;

  return groupWithoutParent;
}

export function assignNodeToGroup(
  diagram: FlowchartDiagram,
  input: { readonly groupId?: string; readonly nodeId: string },
): FlowchartDiagram {
  if (input.groupId !== undefined && !hasGroup(diagram, input.groupId)) {
    return diagram;
  }

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      return { ...node, groupId: input.groupId };
    }),
  };
}

function updateGroup(
  diagram: FlowchartDiagram,
  groupId: string,
  update: (group: FlowchartGroup) => FlowchartGroup,
): FlowchartDiagram {
  return {
    ...diagram,
    groups: (diagram.groups ?? []).map((group) => (group.id === groupId ? update(group) : group)),
  };
}

export function hasGroup(diagram: FlowchartDiagram, groupId: string): boolean {
  return (diagram.groups ?? []).some((group) => group.id === groupId);
}

function canAssignGroupToParent(
  diagram: FlowchartDiagram,
  groupId: string,
  parentGroupId: string | undefined,
): boolean {
  if (!hasGroup(diagram, groupId)) {
    return false;
  }

  if (parentGroupId === undefined) {
    return true;
  }

  if (groupId === parentGroupId || !hasGroup(diagram, parentGroupId)) {
    return false;
  }

  return !isDescendantGroup(diagram.groups ?? [], parentGroupId, groupId);
}

export function isDescendantGroup(
  groups: readonly FlowchartGroup[],
  groupId: string,
  possibleAncestorGroupId: string,
): boolean {
  const group = groups.find((candidate) => candidate.id === groupId);

  if (group?.parentGroupId === undefined) {
    return false;
  }

  return (
    group.parentGroupId === possibleAncestorGroupId ||
    isDescendantGroup(groups, group.parentGroupId, possibleAncestorGroupId)
  );
}

function isEdgeConnectedToGroup(edge: FlowchartDiagram["edges"][number], groupId: string): boolean {
  const { from, to } = edge;

  return (
    (from.type === "group" && from.id === groupId) || (to.type === "group" && to.id === groupId)
  );
}

function getNextGroupOrder(groups: readonly FlowchartGroup[]): number {
  return Math.max(0, ...groups.map((group) => group.order)) + 1;
}
