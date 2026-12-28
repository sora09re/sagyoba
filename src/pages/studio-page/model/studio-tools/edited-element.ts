import { isWrittenDocument } from "../../../../entities/flowchart";
import { toDiagramFileElements, type StudioFile } from "../../../../features/studio-file";
import { normalizeSequenceDiagram } from "../../../../entities/sequence-diagram";
import { toSequenceSelectionItems } from "./sequence-selection";
import type { PaneSelection } from "./use-pane-selection";

type EditableSelection = Pick<
  PaneSelection,
  "elementSelection" | "selectedElement" | "selectedGroupId" | "sequenceSelection"
>;

/** 図の上で編集できる、主に選んでいる要素の ID。選んでいないか、もう図になければ undefined。 */
export function toEditedElementId(
  diagram: StudioFile | undefined,
  selected: EditableSelection,
): string | undefined {
  if (diagram === undefined) return undefined;
  const id = toSelectedId(diagram, selected);
  return toItems(diagram).find((item) => item.id === id)?.id;
}

function toSelectedId(diagram: StudioFile, selected: EditableSelection): string | undefined {
  if (diagram.type === "flowchart") return selected.selectedElement?.id ?? selected.selectedGroupId;
  return diagram.type === "sequence"
    ? toSequenceSelectionItems(selected.sequenceSelection, diagram.id)[0]?.id
    : selected.elementSelection?.id;
}

function toItems(diagram: StudioFile): readonly { readonly id: string }[] {
  if (isWrittenDocument(diagram)) return [];
  if (diagram.type === "flowchart") {
    return [...diagram.nodes, ...diagram.edges, ...(diagram.groups ?? [])];
  }
  if (diagram.type === "sequence") {
    const { extensions = [], messages, participants } = normalizeSequenceDiagram(diagram);
    return [...participants, ...messages, ...extensions];
  }
  const { boxes, links } = toDiagramFileElements(diagram);
  return [...boxes, ...links];
}
