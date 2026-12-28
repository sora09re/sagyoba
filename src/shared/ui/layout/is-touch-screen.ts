/** 指で使う画面か。文字を書く所にフォーカスすると、キーボードが画面の半分を隠す。 */
export function isTouchScreen(): boolean {
  return window.matchMedia("(pointer: coarse)").matches;
}
