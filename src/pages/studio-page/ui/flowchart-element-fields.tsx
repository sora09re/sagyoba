import type { FlowchartDiagram, FlowchartGroup } from "../../../entities/flowchart";
import type { useStudioFiles } from "../model/session/use-studio-files";
import type { toSelectedElementActions } from "../model/flowchart-editor/selected-element-actions";
import { GroupInspector } from "./flowchart-inspector/group-inspector";
import { InspectorPanel } from "./flowchart-inspector/inspector-panel";

type StudioFilesState = ReturnType<typeof useStudioFiles>;
type SelectionState = ReturnType<typeof toSelectedElementActions>;

type FlowchartElementFieldsProps = {
  readonly diagram: FlowchartDiagram;
  readonly filesState: StudioFilesState;
  readonly selectedGroupId: string | undefined;
  readonly selection: SelectionState;
};

/** フローチャートで選んだグループ・ノード・線の欄。 */
export function FlowchartElementFields({
  diagram,
  filesState,
  selectedGroupId,
  selection,
}: FlowchartElementFieldsProps) {
  const selectedGroup =
    selection.selectedElement === undefined
      ? diagram.groups?.find((group) => group.id === selectedGroupId)
      : undefined;
  if (selectedGroup !== undefined) {
    return renderGroupInspector(filesState, diagram, selectedGroup);
  }

  return (
    <InspectorPanel
      diagram={diagram}
      selectedElement={selection.selectedElement}
      onChangeEdgeEndpoint={(edgeId, side, endpoint) =>
        void filesState.updateEdgeEndpoint(edgeId, side, endpoint)
      }
      onChangeEdgeLabel={(edgeId, label) => void filesState.updateEdgeLabel(edgeId, label)}
      onChangeEdgeTechnology={(edgeId, technology) =>
        void filesState.updateEdgeTechnology(edgeId, technology)
      }
      onChangeEdgeType={(edgeId, type) => void filesState.updateEdgeType(edgeId, type)}
      onChangeNodeGroup={(nodeId, groupId) => void filesState.updateNodeGroup(nodeId, groupId)}
      onChangeNodeLabel={(nodeId, label) => void filesState.updateNodeLabel(nodeId, label)}
      onChangeNodeDetails={(nodeId, details) => void filesState.updateNodeDetails(nodeId, details)}
      onChangeNodeKind={(nodeId, kind) => void filesState.updateNodeKind(nodeId, kind)}
      onChangeNodeColor={(nodeId, color) => void filesState.updateNodeColor(nodeId, color)}
      onChangeNodeShape={(nodeId, shape) => void filesState.updateNodeShape(nodeId, shape)}
      onRemoveEdge={selection.removeEdgeAndClearSelection}
      onRemoveNode={selection.removeNodeAndClearSelection}
    />
  );
}

function renderGroupInspector(
  filesState: StudioFilesState,
  diagram: FlowchartDiagram,
  group: FlowchartGroup,
) {
  return (
    <GroupInspector
      diagram={diagram}
      group={group}
      onChangeGroupDirection={(groupId, direction) =>
        void filesState.updateGroupDirection(groupId, direction)
      }
      onChangeGroupInstances={(groupId, instances) =>
        void filesState.updateGroupInstances(groupId, instances)
      }
      onChangeGroupKind={(groupId, kind) => void filesState.updateGroupKind(groupId, kind)}
      onChangeGroupLabel={(groupId, label) => void filesState.updateGroupLabel(groupId, label)}
      onChangeGroupTechnology={(groupId, technology) =>
        void filesState.updateGroupTechnology(groupId, technology)
      }
      onChangeGroupParent={(groupId, parentGroupId) =>
        void filesState.updateGroupParent(groupId, parentGroupId)
      }
      onDeleteGroup={(groupId) => void filesState.deleteGroup(groupId)}
      onUngroup={(groupId) => void filesState.ungroup(groupId)}
    />
  );
}
