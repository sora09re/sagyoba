import { t } from "../../../shared/lib/i18n";
import type { SequenceDiagram } from "../model/sequence-diagram-types";
import { type SequenceSlot, toSequenceFragmentBranches } from "../model/sequence-fragment-tree";
import { toFragmentTabLabel } from "./sequence-fragment-layout";

/** ドラッグの案内に出す、枠（と区切り）の名前。どの枠でもないときは「枠の外」。 */
export function toSlotLabel(diagram: SequenceDiagram, slot: SequenceSlot): string {
  const parent = diagram.extensions
    ?.filter((extension) => extension.kind !== "note")
    .find((container) => container.id === slot.parentId);

  if (parent === undefined) {
    return t("枠の外");
  }

  if (parent.kind === "activation") {
    return t("活性化");
  }

  const label = toFragmentTabLabel(parent);
  const branch = toSequenceFragmentBranches(parent).find((item) => item.id === slot.sectionId);

  return branch === undefined ? label : t("{0}」の「[{1}]", label, branch.label);
}
