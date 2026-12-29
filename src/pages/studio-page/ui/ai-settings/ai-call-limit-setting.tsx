import { NativeSelect } from "@mantine/core";
import { AiCallLimitSchema, maxAiCallLimit, type AiCallLimit } from "#shared/ai-settings.ts";
import { t } from "../../../../shared/lib/i18n";

export type AiCallLimitSettingProps = {
  readonly limit: AiCallLimit;
  readonly onChangeLimit: (limit: AiCallLimit) => void;
};

const choices = Array.from({ length: maxAiCallLimit }, (_, index) => String(index + 1));

/** 画面から同時に呼べる AI の数。 */
export function AiCallLimitSetting({ limit, onChangeLimit }: AiCallLimitSettingProps) {
  return (
    <NativeSelect
      data={choices}
      description={t(
        "多くすると、PC の負荷と AI の利用量が増えます。減らしても、動いている AI は止まりません。どのフォルダでも同じ設定です。",
      )}
      label={t("同時に呼べる AI の数")}
      size="xs"
      value={String(limit)}
      onChange={(event) => {
        onChangeLimit(AiCallLimitSchema.parse(Number(event.currentTarget.value)));
      }}
    />
  );
}
