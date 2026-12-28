import { X } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import { PhoneBarButton } from "../../../../shared/ui/canvas";

/** 「つなぐ」を押した後、相手のノードが押されるのを待つあいだの帯。 */
export function PhoneConnectBar({ onCancel }: { readonly onCancel: () => void }) {
  return (
    <div
      aria-label={t("線をつなぐ")}
      className="canvas-toolbar phone-bar phone-selection-bar"
      role="toolbar"
    >
      <output className="phone-connect-guide">{t("接続先のノードを選んでください")}</output>
      <PhoneBarButton icon={<X size={20} />} label={t("やめる")} onClick={onCancel} />
    </div>
  );
}
