import { ActionIcon, TextInput, Tooltip } from "@mantine/core";
import { FolderPlus, Search } from "lucide-react";
import { t } from "@/shared/lib/i18n";

type FileListToolsProps = {
  /** フォルダを作れないときは undefined。 */
  readonly onAddFolder: (() => void) | undefined;
  readonly onChangeQuery: (query: string) => void;
  readonly query: string;
};

/** 一覧の上に出す、検索の欄と、フォルダを作るボタン。 */
export function FileListTools({ onAddFolder, onChangeQuery, query }: FileListToolsProps) {
  return (
    <div className="diagrams-panel-tools">
      <TextInput
        aria-label={t("名前・本文・コメントを検索")}
        leftSection={<Search size={16} />}
        placeholder={t("名前・本文・コメント")}
        size="xs"
        value={query}
        onChange={(event) => {
          onChangeQuery(event.currentTarget.value);
        }}
      />
      {onAddFolder !== undefined && (
        <Tooltip label={t("新しいフォルダ")}>
          <ActionIcon
            aria-label={t("新しいフォルダ")}
            size={30}
            variant="default"
            onClick={() => {
              // 検索しているあいだは、フォルダを出さない。
              onChangeQuery("");
              onAddFolder();
            }}
          >
            <FolderPlus size={16} />
          </ActionIcon>
        </Tooltip>
      )}
    </div>
  );
}
