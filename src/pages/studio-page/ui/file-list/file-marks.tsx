import { t } from "@/shared/lib/i18n";
import { useNewFiles } from "../../model/new-files";

/** フォルダに新しくできて、まだ開いていないファイルの印。 */
export function NewFileMark({ id }: { readonly id: string }) {
  return useNewFiles().has(id) && <span className="diagram-list-unread">{t("新着")}</span>;
}
