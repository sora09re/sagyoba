import { ActionIcon, Button, Tooltip } from "@mantine/core";
import { Plus, Upload } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";

type FilesPanelActionsProps = {
  readonly onCreate: () => void;
  readonly onImport: () => void;
};

/** 一覧の上に出す、ファイルを作るボタン。 */
export function FilesPanelActions({ onCreate, onImport }: FilesPanelActionsProps) {
  return (
    <div className="diagrams-panel-tools">
      <Button
        className="diagrams-panel-create-button"
        leftSection={<Plus size={16} />}
        size="xs"
        onClick={() => {
          onCreate();
        }}
      >
        {t("新規作成")}
      </Button>
      <Tooltip label={t("Mermaid からインポート")}>
        <ActionIcon
          aria-label={t("Mermaid からインポート")}
          size={30}
          variant="default"
          onClick={onImport}
        >
          <Upload size={16} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}
