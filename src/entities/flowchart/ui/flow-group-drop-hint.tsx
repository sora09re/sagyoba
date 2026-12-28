import { t } from "../../../shared/lib/i18n";
import type { GroupDropHintState } from "./flow-group-drag-state";

const hintOffset = { x: 16, y: 20 };

/** ドラッグ中、離すとグループに入るときだけカーソルの近くに出す案内。 */
export function FlowGroupDropHint({ state }: { readonly state: GroupDropHintState }) {
  const { hint, pointer } = state;

  return (
    <output
      className="flow-group-drop-hint"
      style={{ left: pointer.x + hintOffset.x, top: pointer.y + hintOffset.y }}
    >
      {t("「{0}」に入る", hint.groupLabel)}
    </output>
  );
}
