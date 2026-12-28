type StoredWidth = {
  readonly read: () => number;
  readonly store: (width: number) => void;
};

/** このブラウザで最後に選んだ幅。選んでいないか、min より狭ければ initial にする。 */
export function createStoredWidth(
  storageKey: string,
  { initial, min }: { readonly initial: number; readonly min: number },
): StoredWidth {
  return {
    read: () => {
      try {
        const width = Number(window.localStorage.getItem(storageKey) ?? initial);
        return Number.isFinite(width) && width >= min ? width : initial;
      } catch {
        return initial;
      }
    },
    store: (width) => {
      try {
        window.localStorage.setItem(storageKey, String(width));
      } catch {
        // 残せなくても、開いているあいだは変えた幅で出す。
      }
    },
  };
}
