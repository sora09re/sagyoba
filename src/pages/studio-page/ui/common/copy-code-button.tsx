import { t } from "../../../../shared/lib/i18n";
import { CopyButton } from "./copy-button";

/** コードブロックの中身をコピーするボタン。 */
export function CopyCodeButton({ code }: { readonly code: string }) {
  return <CopyButton className="copy-code-button" label={t("コードをコピー")} text={code} />;
}
