export function readStoredBoolean(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") {
    return fallback;
  }

  const value = window.localStorage.getItem(key);

  if (value === "true") {
    return true;
  }

  return value === "false" ? false : fallback;
}

export function storeBoolean(key: string, value: boolean): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(key, String(value));
  }
}
