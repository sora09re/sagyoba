import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from "@xyflow/react";
import { use, useId } from "react";
import type { EdgeDisplayLine, EdgeType, FlowchartEdgeBend } from "../../../../entities/flowchart";
import { FlowChangeHighlightContext } from "../../../../shared/ui/canvas";
import { FlowEdgeBendHandle } from "./flow-edge-bend-handle";
import { EdgeLabelEditor } from "../canvas-common/flow-edge-label-editor";
import { FlowEdgeMarkerDefinitions } from "./flow-edge-markers";
import { toFlowEdgeMarkerUrls, toStableSvgId } from "../canvas-common/flow-edge-marker-utils";
import { toBendingLabelTransform, toLabelTransform } from "./flow-edge-label-transform";
import type { FlowPoint } from "./flow-node-geometry";
import { useEdgeBend } from "./use-edge-bend";

export type FlowEdgeData = Record<string, unknown> & {
  /** 手で曲げた形。なければ自動の形にする。 */
  readonly bend?: FlowchartEdgeBend;
  readonly displayLines: readonly EdgeDisplayLine[];
  readonly edgeType: EdgeType;
  readonly label: string;
  /** ほかの名前や箱に重なるので、線の真ん中からずらして置く所。 */
  readonly labelPoint?: FlowPoint;
  readonly onChangeBend?: (edgeId: string, bend: FlowchartEdgeBend | undefined) => void;
  readonly onChangeLabel: (edgeId: string, label: string) => void;
  readonly onRemove: (edgeId: string) => void;
  /** 同じ2つのノードの間にほかの線があるとき、重ならないように中心線からずらす量。 */
  readonly parallelOffset: number;
};

export type FlowCanvasEdge = Edge<FlowEdgeData, "flow-edge">;

const noEdgeLabel = undefined;
const emptyFlowEdgeData: FlowEdgeData = {
  displayLines: [],
  edgeType: "normal-arrow",
  label: "",
  onChangeLabel: () => {},
  onRemove: () => {},
  parallelOffset: 0,
};

/**
 * ノードどうしの線。ハンドルの位置ではなく、2つのノードの位置から近い外形の点を選んでつなぐ。
 * ノードを動かすと React Flow の内部の位置が変わり、線もそれに合わせて引き直される。
 */
export function FlowEdge({ data, id, selected, source, style, target }: EdgeProps<FlowCanvasEdge>) {
  const edgeData = data ?? emptyFlowEdgeData;
  // 左右に並べた図に同じ ID の線があっても、印が混ざらないようにする。
  const markerIdPrefix = `flow-edge-${toStableSvgId(useId() + id)}`;
  const markerColor = selected === true ? "var(--app-accent)" : "var(--app-text)";
  const edgeMarkers = toFlowEdgeMarkerUrls(edgeData.edgeType, markerIdPrefix);
  const { handleProps, isBendable, isEditing, route } = useEdgeBend({
    bend: edgeData.bend,
    edgeId: id,
    isSelected: selected === true,
    onChange: edgeData.onChangeBend,
    parallelOffset: edgeData.parallelOffset,
    source,
    target,
  });
  const isFileChanged = use(FlowChangeHighlightContext).edgeIds.includes(id);

  if (route === undefined) {
    return noEdgeLabel;
  }

  const edgePath = route.path;
  return (
    <>
      <FlowEdgeMarkerDefinitions color={markerColor} idPrefix={markerIdPrefix} />
      {isFileChanged && <path className="flow-edge-file-changed" d={edgePath} />}
      <BaseEdge
        id={id}
        markerEnd={edgeMarkers.markerEnd}
        markerStart={edgeMarkers.markerStart}
        path={edgePath}
        style={style}
      />
      <EdgeLabelRenderer>
        <div
          className="flow-edge-controls nodrag nopan"
          data-edge-label={id}
          style={{
            transform: isBendable
              ? toBendingLabelTransform(route)
              : toLabelTransform(route, edgeData.labelPoint),
          }}
        >
          <EdgeLabelEditor
            allowsLineBreaks
            displayLines={edgeData.displayLines}
            edgeId={id}
            label={edgeData.label}
            selected={isEditing}
            onChangeLabel={edgeData.onChangeLabel}
            onRemove={edgeData.onRemove}
          />
        </div>
        {isBendable && <FlowEdgeBendHandle edgeId={id} point={route.labelPoint} {...handleProps} />}
      </EdgeLabelRenderer>
    </>
  );
}
