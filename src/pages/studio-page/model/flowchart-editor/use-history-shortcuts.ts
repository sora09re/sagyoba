import { isEditableTarget } from "../../../../shared/lib/keyboard";
import { useEffect } from "react";

type HistoryShortcutsInput = {
  readonly onRedo: () => void;
  readonly onUndo: () => void;
};

export function useHistoryShortcuts({ onRedo, onUndo }: HistoryShortcutsInput): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target) || !hasModifier(event)) {
        return;
      }

      if (event.key.toLowerCase() === "z" && event.shiftKey) {
        event.preventDefault();
        onRedo();
        return;
      }

      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        onUndo();
        return;
      }

      if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        onRedo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onRedo, onUndo]);
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey;
}
