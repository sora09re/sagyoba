import { use, useEffect } from "react";
import { ActivePaneContext } from "../model/active-pane-context";
import { isEditableTarget } from "../model/flowchart-editor/keyboard-target";

const noCleanup = () => {};

export function useEscapeToClearSelection(onEscape: () => void): void {
  const isActive = use(ActivePaneContext);
  useEffect(() => {
    if (!isActive) return noCleanup;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isTextField(event.target)) {
        onEscape();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isActive, onEscape]);
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** ⌘G（Windows は Ctrl+G）で、選んだものを枠で囲む。フローチャートのグループと同じ。 */
export function useWrapShortcut(onWrap: () => void): void {
  const isActive = use(ActivePaneContext);
  useEffect(() => {
    if (!isActive) return noCleanup;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isWrapShortcut(event)) {
        return;
      }

      // ブラウザの「次を検索」を止める。
      event.preventDefault();

      if (!event.repeat) {
        onWrap();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isActive, onWrap]);
}

function isWrapShortcut(event: KeyboardEvent): boolean {
  return (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "g" &&
    !isEditableTarget(event.target)
  );
}
