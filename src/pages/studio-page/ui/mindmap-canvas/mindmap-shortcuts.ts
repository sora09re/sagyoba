import type { KeyboardEvent } from "react";
import { isTypingKey } from "../../../../shared/lib/keyboard";
import { isEditableTarget } from "../../model/flowchart-editor/keyboard-target";
import type { ArrowKey } from "./mindmap-navigation";

type MindmapShortcutActions = {
  readonly addChild: () => void;
  readonly addSibling: () => void;
  readonly deselect: () => void;
  readonly edit: () => void;
  readonly moveSelection: (key: ArrowKey) => void;
  /** キーボードのフォーカスだけがあるトピックを選ぶ。 */
  readonly select: (topicId: string) => void;
};

/** キャンバスのキー操作。何も選んでいないときの Tab などは、ブラウザに任せる。 */
export function runMindmapShortcut(
  event: KeyboardEvent<HTMLElement>,
  actions: MindmapShortcutActions,
  hasSelection: boolean,
): void {
  if (hasModifier(event) || !isOnCanvas(event)) return;
  const run = hasSelection
    ? toSelectionShortcuts(actions)[event.key]
    : toFocusShortcut(actions, event);
  if (run === undefined) return;
  event.preventDefault();
  if (!event.repeat || event.key.startsWith("Arrow")) run();
}

function toSelectionShortcuts(
  actions: MindmapShortcutActions,
): Readonly<Partial<Record<string, () => void>>> {
  const toArrow = (key: ArrowKey) => () => {
    actions.moveSelection(key);
  };
  return {
    ArrowDown: toArrow("ArrowDown"),
    ArrowLeft: toArrow("ArrowLeft"),
    ArrowRight: toArrow("ArrowRight"),
    ArrowUp: toArrow("ArrowUp"),
    Enter: actions.addSibling,
    Escape: actions.deselect,
    F2: actions.edit,
    Tab: actions.addChild,
  };
}

function toFocusShortcut(
  actions: MindmapShortcutActions,
  { key, target }: KeyboardEvent<HTMLElement>,
): (() => void) | undefined {
  const topicId =
    target instanceof HTMLElement && target.matches(".react-flow__node")
      ? target.dataset.id
      : undefined;
  if (topicId === undefined || (key !== "Enter" && key !== " ")) return undefined;
  return () => {
    actions.select(topicId);
  };
}

function hasModifier(event: KeyboardEvent<HTMLElement>): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

/** 図の上で押したか。操作バーのボタンや、文字を書く所は除く。 */
function isOnCanvas({ currentTarget, nativeEvent, target }: KeyboardEvent<HTMLElement>): boolean {
  return (
    !isTypingKey(nativeEvent) &&
    target instanceof Element &&
    currentTarget.contains(target) &&
    target.closest("button") === null &&
    !isEditableTarget(target)
  );
}
