import { NativeSelect, Text } from "@mantine/core";
import {
  TrashKeepSchema,
  type ByteCount,
  type TrashChange,
  type TrashStatus,
} from "#shared/trash.ts";
import { language, t } from "../../../../shared/lib/i18n";
import { useTrashStatus } from "../../model/file-sync/trash-status";
import { ConfirmButton } from "../confirm-button";

export type TrashSettingProps = { readonly onChangeTrash: (change: TrashChange) => void };

/** ごみ箱の大きさと、自動で消すまでの日数。大きさは、設定を開いたときに読む。 */
export function TrashSetting({ onChangeTrash }: TrashSettingProps) {
  const status = useTrashStatus();
  return status !== undefined && <TrashFields status={status} onChangeTrash={onChangeTrash} />;
}

function TrashFields({
  onChangeTrash,
  status: { files, keep, unusedImages },
}: TrashSettingProps & { readonly status: TrashStatus }) {
  return (
    <section className="setting" aria-label={t("ごみ箱")}>
      <span className="setting-label">{t("ごみ箱")}</span>
      <Text size="xs">{t("ファイル {0}個（{1}）", files.count, toSizeLabel(files.bytes))}</Text>
      {unusedImages.count > 0 && (
        <Text size="xs">
          {t(
            "使われていない画像 {0}枚（{1}）",
            unusedImages.count,
            toSizeLabel(unusedImages.bytes),
          )}
        </Text>
      )}
      <NativeSelect
        data={[
          { label: t("7日後"), value: "7" },
          { label: t("30日後"), value: "30" },
          { label: t("90日後"), value: "90" },
          { label: t("自動で消さない"), value: "never" },
        ]}
        description={t(
          "削除したファイルと、使われなくなった画像を完全に消します。どのフォルダでも同じ設定です。",
        )}
        label={t("自動で消す時期")}
        size="xs"
        value={keep}
        onChange={(event) => {
          onChangeTrash({ action: "keep", keep: TrashKeepSchema.parse(event.currentTarget.value) });
        }}
      />
      {files.count > 0 && (
        <ConfirmButton
          accessibleLabel={t("ごみ箱を空にする")}
          label={t("ごみ箱を空にする")}
          question={t(
            "ごみ箱のファイル{0}個を、コメントや画像と一緒に完全に消します。元に戻せません。消しますか？",
            files.count,
          )}
          onConfirm={() => {
            onChangeTrash({ action: "empty" });
          }}
        />
      )}
    </section>
  );
}

function toSizeLabel(bytes: ByteCount): string {
  const kilobytes = bytes / 1024;
  const [value, unit] =
    kilobytes < 1000 ? [Math.ceil(kilobytes), "kilobyte"] : [kilobytes / 1024, "megabyte"];
  return new Intl.NumberFormat(language, {
    maximumFractionDigits: 1,
    style: "unit",
    unit,
  }).format(value);
}
