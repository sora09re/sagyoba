/** 変換を決める Enter などは、文字の入力として扱う。Safari では、確定した後に 229 で届く。 */
export function isTypingKey(event: Pick<KeyboardEvent, "isComposing" | "keyCode">): boolean {
  // oxlint-disable-next-line typescript/no-deprecated -- Safari で見分ける方法が、ほかにない。
  return event.isComposing || event.keyCode === 229;
}
