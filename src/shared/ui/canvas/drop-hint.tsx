import { toHintMessage, type StateDropHintState } from "./drop-hint-state";

const hintOffset = { x: 16, y: 20 };

/** ドラッグ中、離すと複合状態に入るときだけカーソルの近くに出す案内。 */
export function StateDropHintView({ state }: { readonly state: StateDropHintState }) {
  const { clientPointer, hint } = state;
  return (
    <output
      className="state-drop-hint"
      data-kind={hint.kind}
      style={{ left: clientPointer.x + hintOffset.x, top: clientPointer.y + hintOffset.y }}
    >
      {toHintMessage(hint)}
    </output>
  );
}
