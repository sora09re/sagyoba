import { Modal } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { t } from "@/shared/lib/i18n";
import type { SchedulesProps } from "./schedule-overview";
import { SchedulesPanel } from "./schedules-panel";
import "./schedules.css";

const smallScreenQuery = "(max-width: 760px), (max-height: 500px)";
const readAtOnce = { getInitialValueInEffect: false };

/** 決まった時刻に AI へ頼む予定と、その結果。 */
export function SchedulesModal({
  isOpen,
  onClose,
  ...props
}: SchedulesProps & { readonly isOpen: boolean; readonly onClose: () => void }) {
  const isSmallScreen = useMediaQuery(smallScreenQuery, false, readAtOnce);
  return (
    <Modal
      closeButtonProps={{ "aria-label": t("閉じる") }}
      fullScreen={isSmallScreen}
      opened={isOpen}
      size={680}
      title={t("AI のスケジュール実行")}
      onClose={onClose}
    >
      <SchedulesPanel {...props} />
    </Modal>
  );
}
