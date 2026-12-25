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

/** 1行の欄のキー。Enter で決定、Escape で元の文字に戻す。 */
export function handleInlineInputKeyDown(event: InlineFieldEvent) {
  if (event.nativeEvent.isComposing) return;
  if (event.key === "Enter") {
    event.currentTarget.blur();
  }

  restoreOnEscape(event);
}

/** 改行できる欄のキー。Enter で決定、Shift+Enter で改行、Escape で元の文字に戻す。 */
export function handleInlineTextareaKeyDown(event: EnterEvent & InlineFieldEvent) {
  commitOnEnter(event);
  restoreOnEscape(event);
}

/**
 * 改行できる欄で、押したキーが決定（Enter）なら欄を離れる。決定するかは、ここだけで決める。
 * Shift+Enter は欄がそのまま改行を入れる。変換中の Enter は、変換を確定するだけにする。
 */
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
