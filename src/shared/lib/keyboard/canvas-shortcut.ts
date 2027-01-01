type CanvasShortcutEvent = {
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly currentTarget: EventTarget | null;
  readonly key: string;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly target: EventTarget | null;
};

/** キャンバスの上で ⌘/Ctrl と一緒に押した文字。それ以外と、文字を書く所で押したときは undefined。 */
export function toCanvasShortcutKey(event: CanvasShortcutEvent): string | undefined {
  if (!isCanvasShortcutModifier(event) || !isInsideCanvas(event)) return undefined;
  const { target } = event;
  if (!(target instanceof Element) || isEditable(target)) return undefined;
  return event.key.toLowerCase();
}

function isCanvasShortcutModifier(event: CanvasShortcutEvent): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
}

function isInsideCanvas({ currentTarget, target }: CanvasShortcutEvent): boolean {
  return (
    currentTarget instanceof Element && target instanceof Node && currentTarget.contains(target)
  );
}

function isEditable(target: Element): boolean {
  return (
    (target instanceof HTMLElement && target.isContentEditable) ||
    target.closest("input, textarea, select, [role='textbox']") !== null
  );
}
