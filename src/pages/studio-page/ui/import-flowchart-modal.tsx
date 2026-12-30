import { t } from "../../../shared/lib/i18n";
import { Alert, Button, Group, Modal, Stack, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";

export function ImportFlowchartModal({
  opened,
  onClose,
  onImport,
}: {
  readonly opened: boolean;
  readonly onClose: () => void;
  readonly onImport: (source: string, title: string) => Promise<void>;
}) {
  const { source, title, error, isImporting, setSource, setTitle, importDiagram } =
    useFlowchartImport(onImport, onClose);
  return (
    <Modal
      centered
      opened={opened}
      title={t("Mermaid からインポート")}
      size="lg"
      closeOnClickOutside={!isImporting}
      closeOnEscape={!isImporting}
      withCloseButton={!isImporting}
      onClose={isImporting ? () => {} : onClose}
    >
      <Stack gap="md">
        <TextInput
          label={t("タイトル")}
          placeholder={t("省略できます")}
          value={title}
          disabled={isImporting}
          onChange={(event) => {
            setTitle(event.currentTarget.value);
          }}
        />
        <Textarea
          description={t(
            "flowchart、sequenceDiagram、erDiagram、stateDiagram-v2、classDiagram、mindmap に対応。色とリンクは、画面には出ません。",
          )}
          label={t("Mermaid コード")}
          placeholder={t("flowchart TD\n  A[開始] --> B{確認}\n  B -->|はい| C[完了]")}
          autosize
          minRows={10}
          maxRows={20}
          value={source}
          disabled={isImporting}
          onChange={(event) => {
            setSource(event.currentTarget.value);
          }}
        />
        {error !== "" && (
          <Alert color="red" role="alert" title={t("インポートできませんでした")}>
            {error}
          </Alert>
        )}
        <Group justify="end">
          <Button variant="default" disabled={isImporting} onClick={onClose}>
            {t("キャンセル")}
          </Button>
          <Button
            loading={isImporting}
            disabled={source.trim() === ""}
            onClick={() => void importDiagram()}
          >
            {t("インポート")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function useFlowchartImport(
  onImport: (source: string, title: string) => Promise<void>,
  onClose: () => void,
) {
  const [source, setSource] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const importDiagram = async () => {
    setIsImporting(true);
    setError("");
    try {
      await onImport(source, title);
      setSource("");
      setTitle("");
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("インポートに失敗しました。もう一度お試しください。"),
      );
    }
    setIsImporting(false);
  };
  return { source, title, error, isImporting, setSource, setTitle, importDiagram };
}
