import { Button, Text, TextInput, UnstyledButton } from "@mantine/core";
import { useState } from "react";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { TypedFolderSchema } from "#shared/values.ts";
import { t } from "../../../shared/lib/i18n";
import { ConfirmButton } from "../../../shared/ui/feedback";

export type AiFolderSettingProps = {
  readonly calls: AiCalls;
  readonly onChangeFolder: (change: AiFolderChange) => void;
};

/** 画面から呼ぶ AI を動かすフォルダと、許可したフォルダの一覧。 */
export function AiFolderSetting({ calls, onChangeFolder }: AiFolderSettingProps) {
  const { allowedFolders, folder, missingFolder, names } = calls;
  return (
    <div className="setting">
      {/* 選び直したら、入力の欄も新しいフォルダにする。 */}
      <FolderForm
        key={folder}
        folder={folder}
        missingFolder={missingFolder}
        onChangeFolder={onChangeFolder}
      />
      {allowedFolders.length > 0 && (
        <>
          <Text size="xs">{t("許可したフォルダ（押すと選べます）")}</Text>
          <ul className="ai-folder-list">
            {allowedFolders.map((allowed) => (
              <li key={allowed}>
                <UnstyledButton
                  aria-pressed={allowed === folder}
                  className="ai-folder"
                  onClick={() => {
                    onChangeFolder({ action: "choose", folder: TypedFolderSchema.parse(allowed) });
                  }}
                >
                  {allowed}
                </UnstyledButton>
                <ConfirmButton
                  accessibleLabel={t("{0} の許可を取り消す", allowed)}
                  label={t("取り消す")}
                  question={
                    names.length > 0
                      ? t(
                          "許可を取り消すと、このフォルダで動いている AI も止まります。取り消しますか？",
                        )
                      : undefined
                  }
                  onConfirm={() => {
                    onChangeFolder({ action: "revoke", folder: allowed });
                  }}
                />
              </li>
            ))}
          </ul>
          <Text c="dimmed" size="xs">
            {t("取り消すと、そのフォルダで動いている AI も止まります。")}
          </Text>
        </>
      )}
    </div>
  );
}

type FolderFormProps = Pick<AiCalls, "folder" | "missingFolder"> &
  Pick<AiFolderSettingProps, "onChangeFolder">;

function FolderForm({ folder, missingFolder, onChangeFolder }: FolderFormProps) {
  const [draft, setDraft] = useState<string>(folder);
  return (
    <form
      className="ai-folder-form"
      onSubmit={(event) => {
        event.preventDefault();
        onChangeFolder({ action: "choose", folder: TypedFolderSchema.parse(draft) });
      }}
    >
      <TextInput
        description={t("変更は、次に呼ぶ AI から反映されます。")}
        error={missingFolder === draft && t("このフォルダは見つかりません。")}
        label={t("AI が作業するフォルダ")}
        maxLength={4096}
        size="xs"
        value={draft}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
        }}
      />
      <Button
        disabled={draft.trim() === "" || draft === folder}
        size="xs"
        type="submit"
        variant="default"
      >
        {t("変更")}
      </Button>
    </form>
  );
}
