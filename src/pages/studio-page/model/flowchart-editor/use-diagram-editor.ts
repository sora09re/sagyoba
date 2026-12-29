import {
  type EdgeType,
  type FlowchartDiagram,
  type FlowchartDirection,
  type FlowchartGroupKind,
  type FlowchartEdgeBend,
  type FlowchartEdgeEndpoint,
  type FlowchartEdgeEndpointSide,
  type FlowchartNodeColor,
  type FlowchartNodeKind,
  type FlowchartPosition,
  type FlowchartFragment,
  type NodeShape,
  addEdge,
  bendEdge,
  pasteFlowchartNodes,
  layoutFlowchart,
  assignGroupToGroup,
  addNode,
  assignNodeToGroup,
  changeNodeKind,
  changeGroupDirection,
  changeGroupInstances,
  changeGroupKind,
  changeGroupTechnology,
  changeNodeColor,
  changeNodeShape,
  deleteGroup,
  groupNodes,
  moveNodePosition,
  moveNodesToGroup,
  renameGroup,
  renameNode,
  removeEdge,
  removeElements,
  removeNode,
  removeNodesFromGroup,
  ungroup,
  updateEdge,
  updateNodeDetails,
} from "../../../../entities/flowchart";
import { useDiagramHistory } from "./use-diagram-history";
import { useLatestDiagram } from "./use-latest-diagram";
import { useNodePositionDraft } from "./use-node-position-draft";

type NodeDetailsInput = {
  readonly description?: string;
  readonly technology?: string;
};

const noUpdatedDiagram: FlowchartDiagram | undefined = undefined;

type UpdateSelectedDiagram = (
  updateDiagram: (diagram: FlowchartDiagram) => FlowchartDiagram,
) => Promise<FlowchartDiagram | undefined>;

export function useDiagramEditor(
  selectedStudioFile: FlowchartDiagram | undefined,
  saveDiagram: (diagram: FlowchartDiagram) => Promise<FlowchartDiagram>,
) {
  const history = useDiagramHistory<FlowchartDiagram>(selectedStudioFile?.id);
  const latestDiagram = useLatestDiagram(selectedStudioFile, saveDiagram);
  const updateSelectedDiagram: UpdateSelectedDiagram = (updateDiagram) => {
    const currentDiagram = latestDiagram.read();

    if (currentDiagram === undefined) {
      return Promise.resolve(noUpdatedDiagram);
    }

    const nextDiagram = updateDiagram(currentDiagram);

    if (nextDiagram === currentDiagram) {
      return Promise.resolve(currentDiagram);
    }

    history.pushUndoEntry(currentDiagram);
    return latestDiagram.save(nextDiagram);
  };
  const nodePositionDraft = useNodePositionDraft({
    pushUndoEntry: history.pushUndoEntry,
    readLatestDiagram: latestDiagram.read,
    saveDiagram: latestDiagram.save,
  });
  const groupActions = createGroupActions(updateSelectedDiagram);

  return {
    /** ファイルの変更を、編集と同じように履歴に残して反映する。undefined なら何も変えない。 */
    applyFlowchartUpdate: (update: (diagram: FlowchartDiagram) => FlowchartDiagram | undefined) =>
      updateSelectedDiagram((diagram) => update(diagram) ?? diagram),
    connectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) =>
      updateSelectedDiagram((diagram) => addEdge(diagram, { from, to })),
    ...groupActions,
    ...createNodeActions(updateSelectedDiagram),
    ...createEdgeActions(updateSelectedDiagram),
    redo: () => {
      const currentDiagram = latestDiagram.read();
      const nextDiagram = currentDiagram === undefined ? undefined : history.redo(currentDiagram);
      return nextDiagram === undefined
        ? Promise.resolve(noUpdatedDiagram)
        : latestDiagram.save(nextDiagram);
    },
    ...nodePositionDraft,
    updateNodeLabel: (nodeId: string, label: string) =>
      updateSelectedDiagram((diagram) => renameNode(diagram, { nodeId, label })),
    updateNodePosition: (nodeId: string, x: number, y: number) =>
      updateSelectedDiagram((diagram) => moveNodePosition(diagram, { nodeId, x, y })),
    updateNodeGroup: (nodeId: string, groupId: string | undefined) =>
      updateSelectedDiagram((diagram) => assignNodeToGroup(diagram, { groupId, nodeId })),
    updateNodeKind: (nodeId: string, kind: FlowchartNodeKind) =>
      updateSelectedDiagram((diagram) => changeNodeKind(diagram, { kind, nodeId })),
    updateNodeDetails: (nodeId: string, details: NodeDetailsInput) =>
      updateSelectedDiagram((diagram) => updateNodeDetails(diagram, { ...details, nodeId })),
    updateNodeColor: (nodeId: string, color: FlowchartNodeColor | undefined) =>
      updateSelectedDiagram((diagram) => changeNodeColor(diagram, { color, nodeId })),
    updateNodeShape: (nodeId: string, shape: NodeShape) =>
      updateSelectedDiagram((diagram) => changeNodeShape(diagram, { nodeId, shape })),
    undo: () => {
      const currentDiagram = latestDiagram.read();
      const previousDiagram =
        currentDiagram === undefined ? undefined : history.undo(currentDiagram);
      return previousDiagram === undefined
        ? Promise.resolve(noUpdatedDiagram)
        : latestDiagram.save(previousDiagram);
    },
    canRedo: history.canRedo,
    canUndo: history.canUndo,
  };
}

function createEdgeActions(updateSelectedDiagram: UpdateSelectedDiagram) {
  return {
    updateEdgeEndpoint: (
      edgeId: string,
      side: FlowchartEdgeEndpointSide,
      endpoint: FlowchartEdgeEndpoint,
    ) => updateSelectedDiagram((diagram) => updateEdge(diagram, { edgeId, [side]: endpoint })),
    updateEdgeBend: (edgeId: string, bend: FlowchartEdgeBend | undefined) =>
      updateSelectedDiagram((diagram) => bendEdge(diagram, { bend, edgeId })),
    updateEdgeLabel: (edgeId: string, label: string) =>
      updateSelectedDiagram((diagram) => updateEdge(diagram, { edgeId, label })),
    updateEdgeTechnology: (edgeId: string, technology: string) =>
      updateSelectedDiagram((diagram) => updateEdge(diagram, { edgeId, technology })),
    updateEdgeType: (edgeId: string, type: EdgeType) =>
      updateSelectedDiagram((diagram) => updateEdge(diagram, { edgeId, type })),
    removeEdge: (edgeId: string) =>
      updateSelectedDiagram((diagram) => removeEdge(diagram, { edgeId })),
  };
}

function createGroupActions(updateSelectedDiagram: UpdateSelectedDiagram) {
  return {
    deleteGroup: (groupId: string) =>
      updateSelectedDiagram((diagram) => deleteGroup(diagram, { groupId })),
    groupNodes: (nodeIds: readonly string[]) =>
      updateSelectedDiagram((diagram) => groupNodes(diagram, { nodeIds })),
    moveNodesToGroup: (nodeIds: readonly string[], groupId: string | undefined) =>
      updateSelectedDiagram((diagram) => moveNodesToGroup(diagram, { groupId, nodeIds })),
    removeNodesFromGroup: (nodeIds: readonly string[]) =>
      updateSelectedDiagram((diagram) => removeNodesFromGroup(diagram, { nodeIds })),
    ungroup: (groupId: string) => updateSelectedDiagram((diagram) => ungroup(diagram, { groupId })),
    updateGroupDirection: (groupId: string, direction: FlowchartDirection | undefined) =>
      updateSelectedDiagram((diagram) => changeGroupDirection(diagram, { direction, groupId })),
    updateGroupLabel: (groupId: string, label: string) =>
      updateSelectedDiagram((diagram) => renameGroup(diagram, { groupId, label })),
    updateGroupInstances: (groupId: string, instances: string) =>
      updateSelectedDiagram((diagram) => changeGroupInstances(diagram, { groupId, instances })),
    updateGroupKind: (groupId: string, kind: FlowchartGroupKind) =>
      updateSelectedDiagram((diagram) => changeGroupKind(diagram, { groupId, kind })),
    updateGroupTechnology: (groupId: string, technology: string) =>
      updateSelectedDiagram((diagram) => changeGroupTechnology(diagram, { groupId, technology })),
    updateGroupParent: (groupId: string, parentGroupId: string | undefined) =>
      updateSelectedDiagram((diagram) => assignGroupToGroup(diagram, { groupId, parentGroupId })),
  };
}

function createNodeActions(updateSelectedDiagram: UpdateSelectedDiagram) {
  return {
    autoLayout: () => updateSelectedDiagram(layoutFlowchart),
    addNode: (position?: FlowchartPosition) =>
      updateSelectedDiagram((diagram) => addNode(diagram, { position })),
    removeNode: (nodeId: string) =>
      updateSelectedDiagram((diagram) => removeNode(diagram, { nodeId })),
    removeElements: (input: {
      readonly edgeIds: readonly string[];
      readonly nodeIds: readonly string[];
    }) => updateSelectedDiagram((diagram) => removeElements(diagram, input)),
    pasteNodes: (fragment: FlowchartFragment, offset: FlowchartPosition) =>
      updateSelectedDiagram((diagram) => pasteFlowchartNodes(diagram, fragment, offset)),
  };
}
