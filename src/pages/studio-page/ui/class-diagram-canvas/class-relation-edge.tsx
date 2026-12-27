import { t } from "../../../../shared/lib/i18n";
import { BaseEdge, EdgeLabelRenderer, Position, type EdgeProps } from "@xyflow/react";
import type { ClassDiagramRelation } from "../../../../entities/class-diagram";
import { useId, type CSSProperties } from "react";
import type { FlowEdgeEndpoint, FlowEdgeRoute } from "../flowchart-canvas/flow-edge-outline";
import { EdgeLabelEditor } from "../flowchart-canvas/flow-edge-label-editor";
import { toStableSvgId } from "../flowchart-canvas/flow-edge-marker-utils";
import { toLabelAnchor, useFloatingEdgeRoute } from "../flowchart-canvas/use-floating-edge-route";
import type {
  ClassRelationEdge as ClassRelationEdgeType,
  ClassRelationEditing,
} from "./class-canvas-types";
import { ClassRelationMarkerDefinitions } from "./class-relation-markers";
import {
  resolveClassRelationPresentation,
  toClassRelationMarkerUrls,
} from "./class-relation-presentation";

const noEdge = undefined;

/**
 * クラスどうしの関係の線。フローチャートの線と同じく、2つの箱の位置から近い辺の点を選んでつなぐ。
 * 選ぶと、フローチャートの線と同じく、線の上で名前を書き換えられ、消すこともできる。
 * 印（三角・ひし形・矢印）は関係の種類で決め、ラベルは線の中ほど、多重度は線の両端の近くに書く。
 */
export function ClassRelationEdge({
  data,
  id,
  selected,
  source,
  target,
}: EdgeProps<ClassRelationEdgeType>) {
  const route = useFloatingEdgeRoute(source, target, data?.parallelOffset ?? 0, "class-node");
  const instanceId = useId();
  if (route === undefined || data === undefined) return noEdge;
  const { relation } = data;
  const isSelected = selected === true;
  const color = isSelected ? "var(--app-accent)" : "var(--app-text)";
  const markerIdPrefix = `class-relation-${toStableSvgId(instanceId + id)}`;

  return (
    <>
      <ClassRelationMarkerDefinitions color={color} idPrefix={markerIdPrefix} />
      <BaseEdge
        id={id}
        interactionWidth={18}
        path={route.path}
        style={toRelationStyle(relation.type, color, isSelected)}
        {...toClassRelationMarkerUrls(relation.type, markerIdPrefix)}
      />
      <EdgeLabelRenderer>
        <RelationLabel
          editing={isSelected ? data.editing : undefined}
          id={id}
          label={relation.label ?? ""}
          route={route}
          selected={isSelected}
          onSelect={() => {
            data.onSelect(id);
          }}
        />
        <Cardinality endpoint={route.source} text={relation.fromCardinality} />
        <Cardinality endpoint={route.target} text={relation.toCardinality} />
      </EdgeLabelRenderer>
    </>
  );
}

function toLabelPlace({ labelPoint, labelSide }: FlowEdgeRoute): string {
  return `translate(${labelPoint.x}px, ${labelPoint.y}px) ${toLabelAnchor(labelSide)}`;
}

function toRelationStyle(
  type: ClassDiagramRelation["type"],
  color: string,
  selected: boolean,
): CSSProperties {
  return {
    stroke: color,
    strokeDasharray: resolveClassRelationPresentation(type).dashed ? "7 5" : undefined,
    strokeWidth: selected ? 2.4 : 1.6,
  };
}

/** 関係のラベル。クリックしても関係を選べる。選んでいるあいだは、書き換える欄と消すボタンにする。 */
function RelationLabel({
  editing,
  id,
  label,
  onSelect,
  route,
  selected,
}: {
  /** 選んでいて、編集できるときだけ渡す。 */
  readonly editing: ClassRelationEditing | undefined;
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly route: FlowEdgeRoute;
  readonly selected: boolean;
}) {
  if (editing !== undefined) {
    return (
      <div
        className="flow-edge-controls nodrag nopan"
        data-edge-label={id}
        style={{ transform: toLabelPlace(route) }}
      >
        <EdgeLabelEditor displayLines={[]} edgeId={id} label={label} selected {...editing} />
      </div>
    );
  }
  if (label === "") return noEdge;
  return (
    <button
      aria-label={t("関係 {0}", label)}
      className={`class-relation-label nodrag nopan${selected ? " is-selected" : ""}`}
      data-edge-label={id}
      style={{ transform: toLabelPlace(route) }}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
    >
      {label}
    </button>
  );
}

/** 多重度を、線の端から箱の外へ少し離し、線の横に書く。 */
function Cardinality({
  endpoint,
  text,
}: {
  readonly endpoint: FlowEdgeEndpoint;
  readonly text: ClassDiagramRelation["fromCardinality"];
}) {
  if (text === undefined || text === "") return noEdge;
  const placement = cardinalityPlacements[endpoint.position];
  return (
    <span
      className="class-relation-cardinality"
      style={{
        transform: `translate(${endpoint.x + placement.dx}px, ${endpoint.y + placement.dy}px) ${placement.anchor}`,
      }}
    >
      {text}
    </span>
  );
}

const cardinalityGap = 6;

const cardinalityPlacements = {
  [Position.Bottom]: { anchor: "translate(0, 0)", dx: cardinalityGap, dy: cardinalityGap },
  [Position.Left]: {
    anchor: "translate(-100%, -100%)",
    dx: -cardinalityGap,
    dy: -cardinalityGap / 2,
  },
  [Position.Right]: { anchor: "translate(0, -100%)", dx: cardinalityGap, dy: -cardinalityGap / 2 },
  [Position.Top]: { anchor: "translate(0, -100%)", dx: cardinalityGap, dy: -cardinalityGap },
} as const satisfies Record<
  Position,
  { readonly anchor: string; readonly dx: number; readonly dy: number }
>;
