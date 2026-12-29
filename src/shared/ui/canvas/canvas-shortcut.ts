import type { KeyboardEvent } from "react";

/**
 * キャンバスの上で ⌘/Ctrl と一緒に押した文字。それ以外と、文字を書く所で押したときは undefined。
 * メニューなど、図の外（portal）に描いた部品のキーも React では届くので、除く。
 */
export function toCanvasShortcutKey(event: KeyboardEvent<HTMLElement>): string | undefined {
  const hasModifier = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
  const { currentTarget, target } = event;
  if (!hasModifier || !(target instanceof Element) || !currentTarget.contains(target))
    return undefined;
  return isEditable(target) ? undefined : event.key.toLowerCase();
}

function isEditable(target: Element): boolean {
  return (
    (target instanceof HTMLElement && target.isContentEditable) ||
    target.closest("input, textarea, select, [role='textbox']") !== null
  );
}
