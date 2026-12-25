type EnterEvent = {
  readonly key: string;
  readonly nativeEvent: { readonly isComposing: boolean };
  readonly shiftKey: boolean;
  readonly currentTarget: Pick<HTMLTextAreaElement, "blur">;
  readonly preventDefault: () => void;
};

export function handleInlineInputKeyDown(event: {
  readonly key: string;
  readonly nativeEvent: { readonly isComposing: boolean };
  readonly currentTarget: Pick<HTMLInputElement, "value" | "defaultValue" | "blur">;
}) {
  if (event.nativeEvent.isComposing) return;
  if (event.key === "Enter") {
    event.currentTarget.blur();
  }

  if (event.key === "Escape") {
    event.currentTarget.value = event.currentTarget.defaultValue;
    event.currentTarget.blur();
  }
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
