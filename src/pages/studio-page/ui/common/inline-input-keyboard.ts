type EnterEvent = {
  readonly key: string;
  readonly nativeEvent: { readonly isComposing: boolean };
  readonly shiftKey: boolean;
  readonly currentTarget: Pick<HTMLTextAreaElement, "blur">;
  readonly preventDefault: () => void;
};

type InlineFieldEvent = {
  readonly key: string;
  readonly nativeEvent: { readonly isComposing: boolean };
  readonly currentTarget: Pick<HTMLInputElement, "value" | "defaultValue" | "blur">;
};

export function handleInlineInputKeyDown(event: InlineFieldEvent) {
  if (event.nativeEvent.isComposing) return;
  if (event.key === "Enter") {
    event.currentTarget.blur();
  }

  restoreOnEscape(event);
}

export function handleInlineTextareaKeyDown(event: EnterEvent & InlineFieldEvent) {
  commitOnEnter(event);
  restoreOnEscape(event);
}

export function commitOnEnter(
  event: EnterEvent,
  isComposing: boolean = event.nativeEvent.isComposing,
): void {
  if (event.key !== "Enter" || event.shiftKey || isComposing) return;
  event.preventDefault();
  event.currentTarget.blur();
}

function restoreOnEscape(event: InlineFieldEvent) {
  if (event.nativeEvent.isComposing || event.key !== "Escape") return;
  event.currentTarget.value = event.currentTarget.defaultValue;
  event.currentTarget.blur();
}
