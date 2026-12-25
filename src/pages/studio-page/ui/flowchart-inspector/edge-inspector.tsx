import { t } from "../../../../shared/lib/i18n";
import { Select, Stack } from "@mantine/core";
import type {
  EdgeType,
  FlowchartDiagram,
  FlowchartEdgeEndpoint,
  FlowchartEdgeEndpointSide,
} from "../../../../entities/flowchart";
import { canFlowchartModeHaveEdgeTechnology, isC4Mode } from "../../../../entities/flowchart";
import type { FlowchartMode } from "../../../../entities/flowchart";
import { CommitTextInput } from "../common/commit-text-input";
import { CommitTextarea } from "../common/commit-textarea";
import { ElementHeading } from "../common/element-heading";
import { getEdgeTypeOptions, toEdgeType } from "./inspector-options";

type EdgeInspectorProps = {
  readonly diagram: FlowchartDiagram;
  readonly edge: FlowchartDiagram["edges"][number];
  readonly onChangeEdgeEndpoint: (
    edgeId: string,
    side: FlowchartEdgeEndpointSide,
    endpoint: FlowchartEdgeEndpoint,
  ) => void;
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onChangeEdgeTechnology: (edgeId: string, technology: string) => void;
  readonly onChangeEdgeType: (edgeId: string, type: EdgeType) => void;
  readonly onRemoveEdge: (edgeId: string) => void;
};

export function EdgeInspector({
  diagram,
  edge,
  onChangeEdgeEndpoint,
  onChangeEdgeLabel,
  onChangeEdgeTechnology,
  onChangeEdgeType,
  onRemoveEdge,
}: EdgeInspectorProps) {
  const endpointOptions = toEndpointOptions(diagram);
  const fromEndpoint = resolveInspectorEndpoint(edge, "from");
  const targetEndpoint = resolveInspectorEndpoint(edge, "to");

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("接続")}
        onRemove={() => {
          onRemoveEdge(edge.id);
        }}
      />
      <EdgeTextFields
        edge={edge}
        mode={diagram.mode}
        onChangeEdgeLabel={onChangeEdgeLabel}
        onChangeEdgeTechnology={onChangeEdgeTechnology}
      />
      <Select
        allowDeselect={false}
        data={endpointOptions}
        label={t("接続元")}
        value={toEndpointOptionValue(fromEndpoint)}
        onChange={(value) => {
          const endpoint = toEndpointFromOptionValue(value);

          if (endpoint !== undefined) {
            onChangeEdgeEndpoint(edge.id, "from", endpoint);
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={endpointOptions}
        label={t("接続先")}
        value={toEndpointOptionValue(targetEndpoint)}
        onChange={(value) => {
          const endpoint = toEndpointFromOptionValue(value);

          if (endpoint !== undefined) {
            onChangeEdgeEndpoint(edge.id, "to", endpoint);
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={getEdgeTypeOptions(diagram.mode)}
        label={t("接続スタイル")}
        value={edge.type}
        onChange={(value) => {
          const edgeType = toEdgeType(value);

          if (edgeType !== undefined) {
            onChangeEdgeType(edge.id, edgeType);
          }
        }}
      />
    </Stack>
  );
}

/**
 * 接続のラベル。C4 では「説明」と「技術」に分けて書く。
 * 技術・プロトコルはコンテナ図、コンポーネント図、デプロイメント図で書き、
 * システムコンテキスト図とシステムランドスケープ図では書かない
 * （c4model.com: システムコンテキスト図は技術やプロトコルではなく、人とソフトウェアシステムに注目する。
 * ランドスケープ図は「a system context diagram without a specific focus」）。
 */
function EdgeTextFields({
  edge,
  mode,
  onChangeEdgeLabel,
  onChangeEdgeTechnology,
}: {
  readonly edge: FlowchartDiagram["edges"][number];
  readonly mode: FlowchartDiagram["mode"];
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onChangeEdgeTechnology: (edgeId: string, technology: string) => void;
}) {
  const fields = toEdgeTextFieldLabels(mode);

  return (
    <>
      <CommitTextarea
        label={fields.label}
        placeholder={fields.labelPlaceholder}
        syncKey={edge.id}
        value={edge.label}
        onCommit={(value) => {
          onChangeEdgeLabel(edge.id, value);
        }}
      />
      {canFlowchartModeHaveEdgeTechnology(mode) && (
        <CommitTextInput
          label={fields.technology}
          placeholder={fields.technologyPlaceholder}
          syncKey={`${edge.id}:technology`}
          value={edge.technology ?? ""}
          onCommit={(technology) => {
            onChangeEdgeTechnology(edge.id, technology);
          }}
        />
      )}
    </>
  );
}

type EdgeTextFieldLabels = {
  readonly label: string;
  readonly labelPlaceholder: string;
  readonly technology: string;
  readonly technologyPlaceholder: string;
};

function toEdgeTextFieldLabels(mode: FlowchartMode | undefined): EdgeTextFieldLabels {
  return isC4Mode(mode)
    ? {
        label: t("説明"),
        labelPlaceholder: t("例: 注文を送る"),
        technology: t("技術・プロトコル"),
        technologyPlaceholder: t("例: JSON/HTTPS"),
      }
    : {
        label: t("接続ラベル"),
        labelPlaceholder: t("任意"),
        technology: t("技術・プロトコル"),
        technologyPlaceholder: t("例: JSON/HTTPS"),
      };
}

function toEndpointOptions(diagram: FlowchartDiagram) {
  return [
    ...diagram.nodes
      .toSorted((left, right) => left.order - right.order)
      .map((node) => ({
        label: t("ノード: {0}", node.label),
        value: toEndpointOptionValue({ id: node.id, type: "node" }),
      })),
    ...(diagram.groups ?? [])
      .toSorted((left, right) => left.order - right.order)
      .map((group) => ({
        label: t("グループ: {0}", group.label),
        value: toEndpointOptionValue({ id: group.id, type: "group" }),
      })),
  ];
}

function resolveInspectorEndpoint(
  edge: FlowchartDiagram["edges"][number],
  side: FlowchartEdgeEndpointSide,
): FlowchartEdgeEndpoint {
  if (side === "from") {
    return edge.from ?? { id: edge.fromNodeId, type: "node" };
  }

  return edge.to ?? { id: edge.toNodeId, type: "node" };
}

function toEndpointOptionValue(endpoint: FlowchartEdgeEndpoint): string {
  return `${endpoint.type}:${endpoint.id}`;
}

function toEndpointFromOptionValue(value: string | null): FlowchartEdgeEndpoint | undefined {
  if (value === null) {
    return undefined;
  }

  const [type, ...idParts] = value.split(":");
  const id = idParts.join(":");

  if ((type !== "node" && type !== "group") || id === "") {
    return undefined;
  }

  return { id, type };
}
