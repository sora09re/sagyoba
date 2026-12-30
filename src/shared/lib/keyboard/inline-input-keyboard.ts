import { isTypingKey } from "./typing-key";

type TypingEvent = Parameters<typeof isTypingKey>[0];

type EnterEvent = {
  readonly key: string;
  readonly nativeEvent: TypingEvent;
  readonly shiftKey: boolean;
  readonly currentTarget: Pick<HTMLTextAreaElement, "blur">;
  readonly preventDefault: () => void;
};

type InlineFieldEvent = {
  readonly key: string;
  readonly nativeEvent: TypingEvent;
  readonly currentTarget: Pick<HTMLInputElement, "value" | "defaultValue" | "blur">;
};

export function handleInlineInputKeyDown(event: InlineFieldEvent) {
  if (isTypingKey(event.nativeEvent)) return;
  if (event.key === "Enter") {
    event.currentTarget.blur();
  }

  restoreOnEscape(event);
}

export function handleInlineTextareaKeyDown(event: EnterEvent & InlineFieldEvent) {
  commitOnEnter(event);
  restoreOnEscape(event);
}

export function commitOnEnter(event: EnterEvent): void {
  if (event.key !== "Enter" || event.shiftKey || isTypingKey(event.nativeEvent)) return;
  event.preventDefault();
  event.currentTarget.blur();
}

function restoreOnEscape(event: InlineFieldEvent) {
  if (isTypingKey(event.nativeEvent) || event.key !== "Escape") return;
  event.currentTarget.value = event.currentTarget.defaultValue;
  event.currentTarget.blur();
}
