import { toHintMessage, type StateDropHintState } from "./state-drop-hint-message";

const hintOffset = { x: 16, y: 20 };

export function StateDropHintView({ state }: { readonly state: StateDropHintState }) {
  const { hint, pointer } = state;
  return (
    <output
      className="state-drop-hint"
      data-kind={hint.kind}
      style={{ left: pointer.x + hintOffset.x, top: pointer.y + hintOffset.y }}
    >
      {toHintMessage(hint)}
    </output>
  );
}
