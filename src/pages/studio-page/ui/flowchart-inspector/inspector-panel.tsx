import { t } from "../../../../shared/lib/i18n";
import { Select, Stack } from "@mantine/core";
import {
  canFlowchartModeHaveGroups,
  isC4Mode,
  resolveFlowchartNodeKind,
  toGroupDisplayLabel,
} from "../../../../entities/flowchart";
import type {
  EdgeType,
  FlowchartDiagram,
  FlowchartEdgeEndpoint,
  FlowchartEdgeEndpointSide,
  FlowchartGroup,
  FlowchartNodeColor,
  FlowchartNodeKind,
  NodeShape,
  SelectedElement,
} from "../../../../entities/flowchart";
import { CommitTextarea } from "../../../../shared/ui/commit-input";
import { ElementHeading } from "../element-heading";
import { C4NodeFields, type NodeDetailsChange } from "./c4-node-fields";
import { EdgeInspector } from "./edge-inspector";
import { NodeColorField } from "./node-color-field";
import { NodeTypeField } from "./node-type-field";
import { toGroupFieldLabels } from "./group-field-labels";

type InspectorPanelProps = {
  readonly diagram: FlowchartDiagram;
  readonly selectedElement: SelectedElement | undefined;
  readonly onChangeEdgeEndpoint: (
    edgeId: string,
    side: FlowchartEdgeEndpointSide,
    endpoint: FlowchartEdgeEndpoint,
  ) => void;
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onChangeEdgeTechnology: (edgeId: string, technology: string) => void;
  readonly onChangeEdgeType: (edgeId: string, type: EdgeType) => void;
  readonly onChangeNodeColor: (nodeId: string, color: FlowchartNodeColor | undefined) => void;
  readonly onChangeNodeDetails: (nodeId: string, details: NodeDetailsChange) => void;
  readonly onChangeNodeGroup: (nodeId: string, groupId: string | undefined) => void;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly onChangeNodeKind: (nodeId: string, kind: FlowchartNodeKind) => void;
  readonly onChangeNodeShape: (nodeId: string, shape: NodeShape) => void;
  readonly onRemoveEdge: (edgeId: string) => void;
  readonly onRemoveNode: (nodeId: string) => void;
};

/** 選んだノードか線の欄。 */
export function InspectorPanel(props: InspectorPanelProps) {
  const selectedNode =
    props.selectedElement?.type === "node"
      ? props.diagram.nodes.find((node) => node.id === props.selectedElement?.id)
      : undefined;
  const selectedEdge =
    props.selectedElement?.type === "edge"
      ? props.diagram.edges.find((edge) => edge.id === props.selectedElement?.id)
      : undefined;

  if (selectedNode !== undefined) {
    return (
      <NodeInspector
        diagram={props.diagram}
        groups={props.diagram.groups ?? []}
        node={selectedNode}
        onChangeNodeColor={props.onChangeNodeColor}
        onChangeNodeDetails={props.onChangeNodeDetails}
        onChangeNodeGroup={props.onChangeNodeGroup}
        onChangeNodeLabel={props.onChangeNodeLabel}
        onChangeNodeKind={props.onChangeNodeKind}
        onChangeNodeShape={props.onChangeNodeShape}
        onRemoveNode={props.onRemoveNode}
      />
    );
  }

  return (
    selectedEdge !== undefined && (
      <EdgeInspector
        diagram={props.diagram}
        edge={selectedEdge}
        onChangeEdgeEndpoint={props.onChangeEdgeEndpoint}
        onChangeEdgeLabel={props.onChangeEdgeLabel}
        onChangeEdgeTechnology={props.onChangeEdgeTechnology}
        onChangeEdgeType={props.onChangeEdgeType}
        onRemoveEdge={props.onRemoveEdge}
      />
    )
  );
}

function NodeInspector({
  diagram,
  groups,
  node,
  onChangeNodeColor,
  onChangeNodeDetails,
  onChangeNodeGroup,
  onChangeNodeLabel,
  onChangeNodeKind,
  onChangeNodeShape,
  onRemoveNode,
}: {
  readonly diagram: FlowchartDiagram;
  readonly groups: readonly FlowchartGroup[];
  readonly node: FlowchartDiagram["nodes"][number];
  readonly onChangeNodeColor: (nodeId: string, color: FlowchartNodeColor | undefined) => void;
  readonly onChangeNodeDetails: (nodeId: string, details: NodeDetailsChange) => void;
  readonly onChangeNodeGroup: (nodeId: string, groupId: string | undefined) => void;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly onChangeNodeKind: (nodeId: string, kind: FlowchartNodeKind) => void;
  readonly onChangeNodeShape: (nodeId: string, shape: NodeShape) => void;
  readonly onRemoveNode: (nodeId: string) => void;
}) {
  const isC4 = isC4Mode(diagram.mode);
  const nodeKind = resolveFlowchartNodeKind(node.kind, diagram.mode);

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("ノード")}
        onRemove={() => {
          onRemoveNode(node.id);
        }}
      />
      <CommitTextarea
        label={isC4 ? t("名前") : t("ノードのテキスト")}
        syncKey={node.id}
        value={node.label}
        onCommit={(value) => {
          onChangeNodeLabel(node.id, value);
        }}
      />
      <NodeTypeField
        diagram={diagram}
        node={node}
        onChangeNodeKind={onChangeNodeKind}
        onChangeNodeShape={onChangeNodeShape}
      />
      {!isC4 && <NodeColorField node={node} onChangeNodeColor={onChangeNodeColor} />}
      {nodeKind !== undefined && (
        <C4NodeFields kind={nodeKind} node={node} onChangeNodeDetails={onChangeNodeDetails} />
      )}
      {canFlowchartModeHaveGroups(diagram.mode) && (
        <NodeGroupSelect
          diagram={diagram}
          groups={groups}
          node={node}
          onChangeNodeGroup={onChangeNodeGroup}
        />
      )}
    </Stack>
  );
}

/** ノードが入るグループ。C4 の境界では「注文システム [ソフトウェアシステム]」のように何の境界かを示す。 */
function NodeGroupSelect({
  diagram,
  groups,
  node,
  onChangeNodeGroup,
}: {
  readonly diagram: FlowchartDiagram;
  readonly groups: readonly FlowchartGroup[];
  readonly node: FlowchartDiagram["nodes"][number];
  readonly onChangeNodeGroup: (nodeId: string, groupId: string | undefined) => void;
}) {
  const fieldLabels = toGroupFieldLabels(diagram.mode);
  const groupOptions = [
    { label: fieldLabels.none, value: "" },
    ...groups.map((group) => ({
      label: toGroupDisplayLabel(group, groups, diagram.mode),
      value: group.id,
    })),
  ];

  return (
    <Select
      allowDeselect={false}
      data={groupOptions}
      label={fieldLabels.field}
      value={resolveSelectedGroupId(node.groupId, groups)}
      onChange={(value) => {
        onChangeNodeGroup(node.id, value === "" ? undefined : (value ?? undefined));
      }}
    />
  );
}

function resolveSelectedGroupId(
  groupId: string | undefined,
  groups: readonly FlowchartGroup[],
): string {
  if (groupId === undefined) {
    return "";
  }

  return groups.some((group) => group.id === groupId) ? groupId : "";
}
