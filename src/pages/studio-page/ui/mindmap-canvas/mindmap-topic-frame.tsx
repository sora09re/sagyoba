import type { MindmapTopicShape } from "../../../../entities/flowchart";
import { NodeShapeFrame } from "../flowchart-canvas/flow-node-shape-frame";

const cloud =
  "M 34 74 C 14 78 0 62 10 48 C -4 36 8 18 24 22 C 30 4 58 0 72 12 C 88 -2 118 2 124 18 C 146 12 162 30 150 46 C 162 60 146 78 126 72 C 112 82 90 80 80 72 C 68 82 46 82 34 74 Z";

/** 枠線を CSS で描けない形の輪郭。 */
export function MindmapTopicFrame({ shape }: { readonly shape: MindmapTopicShape }) {
  if (shape === "bang" || shape === "hexagon") return <NodeShapeFrame shape={shape} />;
  return (
    shape === "cloud" && (
      <svg
        aria-hidden="true"
        className="flow-node-frame"
        focusable="false"
        preserveAspectRatio="none"
        viewBox="0 0 160 80"
      >
        <path className="flow-node-frame-outline" d={cloud} />
      </svg>
    )
  );
}
