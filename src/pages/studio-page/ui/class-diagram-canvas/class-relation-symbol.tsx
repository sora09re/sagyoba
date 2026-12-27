import type { ClassDiagramRelation } from "../../../../entities/class-diagram";
import {
  resolveClassRelationPresentation,
  toClassRelationMarkerPath,
} from "./class-relation-presentation";

export function ClassRelationSymbol({ type }: { readonly type: ClassDiagramRelation["type"] }) {
  const presentation = resolveClassRelationPresentation(type);
  return (
    <svg aria-hidden="true" width={48} height={22} viewBox="0 0 48 22">
      <path
        d="M 3 11 H 45"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeDasharray={presentation.dashed ? "4 3" : undefined}
      />
      <path
        d={toClassRelationMarkerPath(type, { x: 3, y: 11 }, { x: 45, y: 11 })}
        fill={
          type === "composition" ? "currentColor" : "var(--app-panel-bg, var(--mantine-color-body))"
        }
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </svg>
  );
}
