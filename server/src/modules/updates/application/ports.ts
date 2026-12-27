import type { AppVersion } from "#shared/values.ts";

/** npm に公開している Sagyoba。 */
export interface NpmPackage {
  /** 手元に入れて、起動できることまで確かめる。動いている版は変えない。 */
  readonly download: (version: AppVersion) => Promise<void>;
  readonly findLatest: () => Promise<AppVersion>;
}

/** 動いているサーバーを止めて、渡した版で起動し直す。 */
export type Restart = (version: AppVersion) => Promise<void>;
