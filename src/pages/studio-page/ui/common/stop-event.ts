import type { SyntheticEvent } from "react";

export function stopEvent(event: SyntheticEvent) {
  event.stopPropagation();
}
