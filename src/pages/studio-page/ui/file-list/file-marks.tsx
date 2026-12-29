import { Circle } from "lucide-react";
import type { AiName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { useNewFiles } from "../../model/workspace/new-files";

export type WorkingMarkProps = {
  /** このファイルや会話のコメントに、今対応している AI。いなければ undefined。 */
  readonly workingAis: readonly AiName[] | undefined;
};

/** AI が対応しているあいだだけ、一覧の名前の右に出すオレンジの点。 */
export function WorkingMark({ workingAis }: WorkingMarkProps) {
  return (
    workingAis !== undefined && (
      <span className="diagram-list-working">
        <Circle aria-label={t("{0} が対応中です", workingAis.join(t("、")))} size={8} />
      </span>
    )
  );
}

/** フォルダに新しくできて、まだ開いていないファイルの印。 */
export function NewFileMark({ id }: { readonly id: string }) {
  return useNewFiles().has(id) && <span className="diagram-list-unread">{t("新着")}</span>;
}
