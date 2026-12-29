const storageKey = "sagyoba.last-opened-diagram";
const sideStorageKey = "sagyoba.side-document";

/** 最後に開いていた図の ID。読み直したときに、ほかの図へ移らないようにする。 */
export function readLastOpenedFile(): string | undefined {
  try {
    return window.localStorage.getItem(storageKey) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeLastOpenedFile(id: string): void {
  try {
    window.localStorage.setItem(storageKey, id);
  } catch {
    // 残せなくても、開いているあいだは困らない。
  }
}

/** 右に並べて開いていたものの ID。並べていなければ undefined。 */
export function readSideDocumentId(): string | undefined {
  try {
    return window.localStorage.getItem(sideStorageKey) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeSideDocumentId(id: string | undefined): void {
  try {
    if (id === undefined) window.localStorage.removeItem(sideStorageKey);
    else window.localStorage.setItem(sideStorageKey, id);
  } catch {
    // 残せなくても、開いているあいだは困らない。
  }
}

export function clearSideDocumentId(): void {
  const none: string | undefined = undefined;
  writeSideDocumentId(none);
}
