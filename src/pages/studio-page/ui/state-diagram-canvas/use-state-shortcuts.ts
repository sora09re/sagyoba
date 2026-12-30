import type { KeyboardEvent } from "react";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { toCanvasShortcutKey } from "../../../../shared/lib/keyboard";

type ShortcutActions = {
  readonly canCopy: boolean;
  readonly canGroup: boolean;
  readonly canPaste: boolean;
  readonly copy: () => void;
  readonly deleteSelection: () => void;
  readonly group: () => Promise<void>;
  readonly paste: () => Promise<void>;
};

/**
 * キャンバスのキー操作。⌘/Ctrl+G で複合状態にする、⌘/Ctrl+C・V でコピー・貼り付け、
 * Delete・Backspace で選んだものを図から削除する（React Flow 自身の削除は使わない）。
 * Delete・Backspace のほかは、返した関数をキャンバスの onKeyDown に渡して受け取る。
 */
export function useStateShortcuts(
  actions: ShortcutActions,
): (event: KeyboardEvent<HTMLElement>) => void {
  useDeleteSelectionShortcut({ onDeleteSelection: actions.deleteSelection });

  return (event) => {
    const key = toShortcutKey(event);
    const run = key === undefined ? undefined : toShortcutRun(key, actions);
    if (run === undefined) return;
    // ブラウザの「次を検索」などを止める。
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run();
  };
}

/** 押せる操作なら、その操作を返す。⌘/Ctrl+G は押せないときもブラウザの検索を止めるため空の操作を返す。 */
function toShortcutRun(key: "c" | "g" | "v", actions: ShortcutActions): (() => void) | undefined {
  if (key === "g") return () => void (actions.canGroup ? actions.group() : undefined);
  if (key === "c") return actions.canCopy ? actions.copy : undefined;
  return actions.canPaste ? () => void actions.paste() : undefined;
}

const shortcutKeys = new Set(["c", "g", "v"] as const);

function toShortcutKey(event: KeyboardEvent<HTMLElement>): "c" | "g" | "v" | undefined {
  const pressed = toCanvasShortcutKey(event);
  return [...shortcutKeys].find((key) => key === pressed);
}
