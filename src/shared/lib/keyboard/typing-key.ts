/** 変換を決める Enter などは、文字の入力として扱う。Safari では、確定した後に 229 で届く。 */
export function isTypingKey(event: Pick<KeyboardEvent, "isComposing" | "keyCode">): boolean {
  // oxlint-disable-next-line typescript/no-deprecated -- Safari で見分ける方法が、ほかにない。
  return event.isComposing || event.keyCode === 229;
}

/** 変換中の文字入力。キー判定とは別に、InputEvent の変換中だけを見る。 */
export function isComposingInput(event: Event): boolean {
  return event instanceof InputEvent && event.isComposing;
}
