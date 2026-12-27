import { t } from "../../../../shared/lib/i18n";
import { BaseEdge, EdgeLabelRenderer, Position, type EdgeProps } from "@xyflow/react";
import type { ErDiagramCardinality, ErDiagramRelationship } from "../../../../entities/er-diagram";
import { toEndAngles } from "../flowchart-canvas/flow-edge-curve";
import type { FlowEdgeEndpoint, FlowEdgeRoute } from "../flowchart-canvas/flow-edge-outline";
import { toLabelAnchor, useFloatingEdgeRoute } from "../flowchart-canvas/use-floating-edge-route";
import type { ErRelationshipEdge as ErRelationshipEdgeType } from "./er-canvas-types";
import { ErCardinalitySymbol } from "./er-cardinality-symbol";

const noEdge = undefined;

/** 自分への線の、多重度の記号の向き。線が出る辺から外へ向ける。 */
const sideAngles = {
  [Position.Bottom]: 90,
  [Position.Left]: 180,
  [Position.Right]: 0,
  [Position.Top]: 270,
} as const satisfies Record<Position, number>;

/** エンティティどうしの関係の線。識別関係は実線、そうでない関係は破線にする（Mermaid と同じ）。 */
export function ErRelationshipEdge({
  data,
  id,
  selected,
  source,
  target,
}: EdgeProps<ErRelationshipEdgeType>) {
  const route = useFloatingEdgeRoute(source, target, data?.parallelOffset ?? 0, "er-entity");
  if (route === undefined || data === undefined) return noEdge;
  const { relationship } = data;
  const color = selected === true ? "var(--app-accent)" : "var(--app-text-muted)";

  return (
    <>
      <BaseEdge
        id={id}
        interactionWidth={18}
        path={route.path}
        style={{
          stroke: color,
          strokeDasharray: relationship.identifying === true ? undefined : "6 5",
          strokeWidth: selected === true ? 2.4 : 1.6,
        }}
      />
      <Cardinalities color={color} relationship={relationship} route={route} />
      <RelationshipLabel
        id={id}
        label={relationship.label}
        route={route}
        selected={selected === true}
        onSelect={data.onSelect}
      />
    </>
  );
}

/** 関係のラベル。クリックしても関係を選べる。 */
function RelationshipLabel({
  id,
  label,
  onSelect,
  route,
  selected,
}: {
  readonly id: string;
  readonly label: string;
  readonly onSelect: (relationshipId: string) => void;
  readonly route: FlowEdgeRoute;
  readonly selected: boolean;
}) {
  if (label === "") return noEdge;
  return (
    <EdgeLabelRenderer>
      <button
        aria-label={t("関係 {0}", label)}
        className={`class-relation-label nodrag nopan${selected ? " is-selected" : ""}`}
        data-edge-label={id}
        data-er-relationship-id={id}
        style={{
          transform: `translate(${route.labelPoint.x}px, ${route.labelPoint.y}px) ${toLabelAnchor(route.labelSide)}`,
        }}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onSelect(id);
        }}
      >
        {label}
      </button>
    </EdgeLabelRenderer>
  );
}

/** 線の両端の、多重度の記号。 */
function Cardinalities({
  color,
  relationship,
  route,
}: {
  readonly color: string;
  readonly relationship: ErDiagramRelationship;
  readonly route: FlowEdgeRoute;
}) {
  const angles = toEndAngles(route.path);

  return (
    <g style={{ color }}>
      <Cardinality
        angle={angles?.source}
        endpoint={route.source}
        value={relationship.fromCardinality}
      />
      <Cardinality
        angle={angles?.target}
        endpoint={route.target}
        value={relationship.toCardinality}
      />
    </g>
  );
}

/** 多重度の記号。斜めの線でも離れないように、線の向きに合わせて置く。 */
function Cardinality({
  angle,
  endpoint,
  value,
}: {
  readonly angle: number | undefined;
  readonly endpoint: FlowEdgeEndpoint;
  readonly value: ErDiagramCardinality;
}) {
  return (
    <ErCardinalitySymbol
      angle={angle ?? sideAngles[endpoint.position]}
      cardinality={value}
      x={endpoint.x}
      y={endpoint.y}
    />
  );
}
