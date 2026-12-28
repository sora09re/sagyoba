import { useSyncExternalStore } from "react";
import type { TrashStatus } from "#shared/trash.ts";

let status: TrashStatus | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** サーバーから届いた、ごみ箱の様子。 */
export function receiveTrashStatus(next: TrashStatus): void {
  status = next;
  for (const listener of listeners) listener();
}

/** まだ届いていなければ undefined。 */
export const useTrashStatus = (): TrashStatus | undefined =>
  useSyncExternalStore(subscribe, () => status);
