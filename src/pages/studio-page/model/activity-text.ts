import type { AiActivity } from "#shared/ai-activity.ts";
import { t } from "../../../shared/lib/i18n";

const labels = {
  edit: t("ファイルを書いています"),
  other: t("ツールを使っています"),
  read: t("ファイルを読んでいます"),
  run: t("コマンドを実行しています"),
  search: t("検索しています"),
  web: t("Web で調べています"),
} satisfies Record<Exclude<AiActivity["action"], "say">, string>;

/** AI がしていることを表す文。話した言葉は、そのまま出す。 */
export function toActivityText({ action, detail }: AiActivity): string {
  if (action === "say") return detail ?? "";
  return detail === undefined ? labels[action] : t("{0}: {1}", labels[action], detail);
}
