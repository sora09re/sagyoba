import type { AppVersion } from "#shared/values.ts";

/** 数字の大きさで比べる。文字のまま比べると、0.1.9 が 0.1.10 より新しくなる。 */
export const isNewer = (version: AppVersion, current: AppVersion): boolean =>
  version.localeCompare(current, "en", { numeric: true }) > 0;
