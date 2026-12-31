import type { SyntheticEvent } from "react";

/** キャンバスのドラッグや選択に、この操作を渡さない。 */
export function stopEvent(event: SyntheticEvent): void {
  event.stopPropagation();
}
