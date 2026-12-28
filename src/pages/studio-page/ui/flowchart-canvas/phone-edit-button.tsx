import { SlidersHorizontal } from "lucide-react";
import { use } from "react";
import { t } from "../../../../shared/lib/i18n";
import { EditElementContext } from "../../../../shared/ui/comment-ports";
import { PhoneBarButton } from "../../../../shared/ui/canvas";

const noButton = undefined;

/** 選んだものの編集の吹き出しを開く。 */
export function PhoneEditButton() {
  const edit = use(EditElementContext);
  return edit === undefined ? (
    noButton
  ) : (
    <PhoneBarButton icon={<SlidersHorizontal size={20} />} label={t("編集")} onClick={edit} />
  );
}
