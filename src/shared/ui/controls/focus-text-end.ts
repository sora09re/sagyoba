/** 欄に入り、続きから書けるように、文字の終わりへカーソルを置く。input はもとから終わりに置かれる。 */
export function focusTextEnd(field: HTMLElement | null | undefined): void {
  field?.focus();

  if (field instanceof HTMLTextAreaElement) {
    field.setSelectionRange(field.value.length, field.value.length);
  }
}
