import { readSyncKeyHash, SyncKeySchema, type SyncKey } from "#shared/values.ts";

const storageKey = "sagyoba.sync-key";

/**
 * 端末に出た URL から、同期のサーバーの合言葉を読む。
 * 次に開くときとほかのタブのためにブラウザに残し、URL からは消す。
 */
export function readSyncKey(): SyncKey | undefined {
  const { hash, pathname, search } = window.location;
  const opened = readSyncKeyHash(hash);
  if (opened !== undefined) {
    localStorage.setItem(storageKey, opened);
    window.history.replaceState(window.history.state, "", `${pathname}${search}`);
  }
  return opened ?? SyncKeySchema.safeParse(localStorage.getItem(storageKey)).data;
}
