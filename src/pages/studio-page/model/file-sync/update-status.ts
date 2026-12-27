import { useSyncExternalStore } from "react";
import type { UpdateRequest, UpdateStatus } from "#shared/app-updates.ts";

/** 頼んでから返事が届くまでの、画面だけが知っている様子も含む。 */
export type UpdateState = UpdateStatus | { readonly kind: "checking" | "installing" };

let state: UpdateState | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function change(next?: UpdateState): void {
  state = next;
  for (const listener of listeners) listener();
}

/** 新しい版の確認と更新を頼み、返事を受け取る。send は、送れたかどうかを返す。 */
export const createUpdateExchange = (send: (request: UpdateRequest) => boolean) => ({
  /** 切れたら返事は届かないので、待つのをやめる。 */
  disconnect: () => {
    change();
  },
  receive: (status: UpdateStatus) => {
    change(status);
  },
  request: (request: UpdateRequest) => {
    if (send(request)) change({ kind: request.action === "check" ? "checking" : "installing" });
  },
});

/** まだ確かめていなければ undefined。 */
export const useUpdateState = (): UpdateState | undefined =>
  useSyncExternalStore(subscribe, () => state);
