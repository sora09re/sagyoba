import type { AppVersion } from "#shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";

/** npm に公開した Sagyoba。 */
export interface Releases {
  readonly findLatest: () => Promise<AppVersion>;
  /** 今の版とは別の場所に入れ、コマンドの本体の場所を返す。 */
  readonly install: (version: AppVersion) => Promise<FilePath>;
}
