import type { StudioFile } from "../../../../entities/flowchart";
import type { PaneSelection } from "./use-pane-selection";

/** AI に知らせる、選んでいる要素の ID。 */
export type ReportedSelection = {
  readonly edgeIds: readonly string[];
  readonly groupIds: readonly string[];
  readonly nodeIds: readonly string[];
};

type Selection = Pick<
  PaneSelection,
  "elementSelection" | "selectedElement" | "selectedGroupId" | "selectedNodeIds"
>;

const nothing: ReportedSelection = { edgeIds: [], groupIds: [], nodeIds: [] };
/** 要素の種類を分けずに、1つだけ選ぶ図。 */
const singleSelectionTypes: ReadonlySet<StudioFile["type"]> = new Set([
  "class",
  "er",
  "mindmap",
  "state",
]);

/** 開いている図の種類に合わせて、選んでいる要素を集める。 */
export function toReportedSelection(diagram: StudioFile, selected: Selection): ReportedSelection {
  if (diagram.type === "flowchart") return toFlowchartSelection(selected);
  const id = singleSelectionTypes.has(diagram.type) ? selected.elementSelection?.id : undefined;
  return id === undefined ? nothing : { edgeIds: [id], groupIds: [], nodeIds: [id] };
}

function toFlowchartSelection({
  selectedElement,
  selectedGroupId,
  selectedNodeIds,
}: Selection): ReportedSelection {
  const hasGroup = selectedElement === undefined && selectedGroupId !== undefined;
  return {
    edgeIds: selectedElement?.type === "edge" ? [selectedElement.id] : [],
    groupIds: hasGroup ? [selectedGroupId] : [],
    nodeIds: selectedNodeIds,
  };
}
