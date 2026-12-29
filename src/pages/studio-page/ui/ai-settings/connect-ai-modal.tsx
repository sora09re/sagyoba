import { Modal } from "@mantine/core";
import { t } from "../../../../shared/lib/i18n";
import { AiConnection, type AiStatusProps } from "./ai-status";

type ConnectAiModalProps = {
  /** 同期していなければ undefined。 */
  readonly ai: AiStatusProps | undefined;
  readonly isOpen: boolean;
  readonly onClose: () => void;
};

/** コメントを書く所から開く、AI をつなぐ方法。メニューを閉じていても見られる。 */
export function ConnectAiModal({ ai, isOpen, onClose }: ConnectAiModalProps) {
  return (
    ai !== undefined && (
      <Modal centered opened={isOpen} size="sm" title={t("AI との接続")} onClose={onClose}>
        <AiConnection {...ai} />
      </Modal>
    )
  );
}
