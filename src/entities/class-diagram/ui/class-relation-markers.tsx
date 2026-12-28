import { toClassRelationMarkerId } from "./class-relation-presentation";

/**
 * 関係の線の端の印。印は線の端（箱の外形の上）に先を合わせる。
 * 始点に付ける印（継承・実装の三角、集約・合成のひし形）は、auto-start-reverse で箱の方へ向ける。
 */
export function ClassRelationMarkerDefinitions({
  color,
  idPrefix,
}: {
  readonly color: string;
  readonly idPrefix: string;
}) {
  return (
    <defs>
      <marker
        id={toClassRelationMarkerId(idPrefix, "arrow")}
        markerHeight="12"
        markerUnits="userSpaceOnUse"
        markerWidth="12"
        orient="auto-start-reverse"
        refX="11"
        refY="6"
        viewBox="0 0 12 12"
      >
        <path
          d="M 1 1 L 11 6 L 1 11"
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
        />
      </marker>
      <marker
        id={toClassRelationMarkerId(idPrefix, "triangle")}
        markerHeight="16"
        markerUnits="userSpaceOnUse"
        markerWidth="16"
        orient="auto-start-reverse"
        refX="15"
        refY="8"
        viewBox="0 0 16 16"
      >
        <path
          d="M 1 1 L 15 8 L 1 15 z"
          fill="var(--app-panel-bg)"
          stroke={color}
          strokeLinejoin="round"
          strokeWidth="1.6"
        />
      </marker>
      {(["diamond", "diamond-filled"] as const).map((kind) => (
        <marker
          id={toClassRelationMarkerId(idPrefix, kind)}
          key={kind}
          markerHeight="14"
          markerUnits="userSpaceOnUse"
          markerWidth="22"
          orient="auto-start-reverse"
          refX="21"
          refY="7"
          viewBox="0 0 22 14"
        >
          <path
            d="M 1 7 L 11 1 L 21 7 L 11 13 z"
            fill={kind === "diamond" ? "var(--app-panel-bg)" : color}
            stroke={color}
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </marker>
      ))}
    </defs>
  );
}
