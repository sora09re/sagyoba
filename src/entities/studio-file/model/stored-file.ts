import { isDiagram } from "./studio-file-validation";
import { isObjectRecord, type FlowchartEdgeEndpoint } from "@/entities/flowchart/@x/studio-file";
import type { StudioFile } from "./types";

/** 保存先から読んだ値を、今の形のファイルにする。正しい形でなければ undefined。 */
export function readStoredFile(value: unknown): StudioFile | undefined {
  const file = withEdgeEndpoints(value);
  return isDiagram(file) ? file : undefined;
}

/**
 * 0.1.44 までの線は、両端を fromNodeId と toNodeId にも持ち、from と to がないことがあった。
 * from と to だけの形に直す。
 */
function withEdgeEndpoints(value: unknown): unknown {
  if (!isObjectRecord(value) || value.type !== "flowchart" || !Array.isArray(value.edges)) {
    return value;
  }
  const groups: readonly unknown[] = Array.isArray(value.groups) ? value.groups : [];
  const groupIds = new Set(groups.map((group) => (isObjectRecord(group) ? group.id : undefined)));
  const toEndpoint = (id: unknown): FlowchartEdgeEndpoint | undefined =>
    typeof id === "string" ? { id, type: groupIds.has(id) ? "group" : "node" } : undefined;

  return {
    ...value,
    edges: value.edges.map((edge: unknown) => {
      if (!isObjectRecord(edge)) return edge;
      const { fromNodeId, toNodeId, ...rest } = edge;
      return {
        ...rest,
        from: rest.from ?? toEndpoint(fromNodeId),
        to: rest.to ?? toEndpoint(toNodeId),
      };
    }),
  };
}
