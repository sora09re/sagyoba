import { useSyncExternalStore } from "react";

type StoredSet = {
  readonly read: () => ReadonlySet<string>;
  readonly use: () => ReadonlySet<string>;
  readonly write: (next: ReadonlySet<string>) => void;
};

/** このブラウザに残す、文字の集まり。maxCount を超えたら、古いものから忘れる。 */
export function createStoredSet(storageKey: string, maxCount: number): StoredSet {
  const listeners = new Set<() => void>();
  let values: ReadonlySet<string> | undefined;
  const read = () => {
    values ??= new Set(readStored(storageKey));
    return values;
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return {
    read,
    use: () => useSyncExternalStore(subscribe, read),
    write: (next) => {
      values = new Set([...next].slice(-maxCount));
      try {
        window.localStorage.setItem(storageKey, JSON.stringify([...values]));
      } catch {
        // 残せなくても、この画面を開いているあいだは覚えている。
      }
      for (const listener of listeners) listener();
    },
  };
}

function readStored(storageKey: string): readonly string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(value) ? value.filter((key) => typeof key === "string") : [];
  } catch {
    return [];
  }
}
