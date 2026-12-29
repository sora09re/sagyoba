import { isEditableTarget } from "../../../../shared/ui/controls";
import { use, useEffect } from "react";
import { ActivePaneContext } from "../workspace/active-pane-context";

type DeleteSelectionShortcutInput = {
  /** false のときは Delete キーを拾わない。省略すると true。 */
  readonly enabled?: boolean;
  readonly onDeleteSelection: () => void;
};

const noCleanup = () => {};

export function useDeleteSelectionShortcut({
  enabled = true,
  onDeleteSelection,
}: DeleteSelectionShortcutInput): void {
  const isActive = use(ActivePaneContext);
  useEffect(() => {
    if (!enabled || !isActive) return noCleanup;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isDeleteKey(event) || isEditableTarget(event.target)) {
        return;
      }

      event.preventDefault();
      onDeleteSelection();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, isActive, onDeleteSelection]);
}

function isDeleteKey(event: KeyboardEvent): boolean {
  return event.key === "Backspace" || event.key === "Delete";
}
