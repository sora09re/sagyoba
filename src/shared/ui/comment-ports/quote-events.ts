/** 選んだ所や、出ている所が変わった。 */
export const quoteChangeEvent = "studio-quote-change";
/** HTML の枠の中が押された。枠の中のクリックは、外には届かない。位置は枠の左上から測る。 */
export const htmlPressEvent = "studio-html-press";

export function announceQuoteChange(frame: HTMLIFrameElement): void {
  frame.dispatchEvent(new Event(quoteChangeEvent, { bubbles: true }));
}

export function announceHtmlPress(
  frame: HTMLIFrameElement,
  { clientX, clientY }: MouseEvent,
): void {
  frame.dispatchEvent(new MouseEvent(htmlPressEvent, { bubbles: true, clientX, clientY }));
}
