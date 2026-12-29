import { Text } from "@mantine/core";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { AllowFolder } from "../ai-settings/call-ai";

/** AI を動かすフォルダの許可。まだのときだけ出す。 */
export function FolderPermission({
  calls: { allowedFolders, folder },
  onChangeFolder,
}: {
  readonly calls: Pick<AiCalls, "allowedFolders" | "folder">;
  readonly onChangeFolder: (change: AiFolderChange) => void;
}) {
  return (
    !allowedFolders.includes(folder) && (
      <div className="schedule-permission">
        <Text size="sm">
          {t("予定を実行するには、このフォルダで AI の実行を許可してください。")}
        </Text>
        <AllowFolder key={folder} folder={folder} onChangeFolder={onChangeFolder} />
      </div>
    )
  );
}

/** 毎回は読まなくてよい決まり。一番下に小さく出す。 */
export function ScheduleNotes({ folder }: Pick<AiCalls, "folder">) {
  return (
    <div className="schedule-notes">
      <p>
        {t(
          "Sagyoba を開いているあいだに実行します。閉じているあいだに過ぎた予定は、次に開いたときに1回だけ実行します。",
        )}
      </p>
      <p>
        {t("AI が作業するフォルダ（メニューの設定で変更できます）")}
        <br />
        {folder}
      </p>
    </div>
  );
}
