import { NativeSelect, TextInput } from "@mantine/core";
import { aiLabels, type AiKind } from "#shared/ai-settings.ts";
import type { AiModelChoice } from "#shared/ai-settings.ts";
import { AiModelSchema } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { toEfforts } from "../../model/workspace/ai-efforts";
import { toAiSettings, type AiSettingsDraft } from "../../model/workspace/ai-settings-draft";

/** モデルの名前には使えない文字で始めて、候補と重ならないようにする。 */
const typedOption = "-typed";

const modelExamples: Readonly<Record<AiKind, string>> = {
  claude: "claude-opus-5-6",
  codex: "gpt-6-luna",
  gemini: "gemini-helium",
};

type AiSettingsFieldsProps = {
  readonly draft: AiSettingsDraft;
  readonly kind: AiKind;
  /** モデルの候補。 */
  readonly models: readonly AiModelChoice[];
  readonly onDraft: (draft: AiSettingsDraft) => void;
  /** 並べるボタンや欄と同じ高さにする。 */
  readonly size: "sm" | "xs";
};

/** モデルと考える深さを選ぶ欄。 */
export function AiSettingsFields({ draft, kind, models, onDraft, size }: AiSettingsFieldsProps) {
  const { effort, isTyping, model, storedModel } = draft;
  const label = aiLabels[kind];
  const names = new Set<string>(models.map(({ name }) => name));
  if (storedModel !== "") names.add(storedModel);
  const efforts = toEfforts(models, AiModelSchema.safeParse(model).data);
  return (
    <>
      <NativeSelect
        aria-label={t("{0} のモデル", label)}
        data={[
          { label: t("PC の設定を使う"), value: "" },
          ...names,
          { label: t("名前を入力する"), value: typedOption },
        ]}
        label={t("モデル")}
        size={size}
        value={isTyping ? typedOption : model}
        onChange={({ currentTarget: { value } }) => {
          const isTyped = value === typedOption;
          onDraft({ effort, isTyping: isTyped, model: isTyped ? "" : value, storedModel });
        }}
      />
      <NativeSelect
        aria-label={t("{0} の thinking レベル", label)}
        data={[{ label: t("PC の設定を使う"), value: "" }, ...efforts]}
        label={t("thinking レベル")}
        size={size}
        value={efforts.find((choice) => choice === effort) ?? ""}
        onChange={({ currentTarget: { value } }) => {
          onDraft({ effort: value, isTyping, model, storedModel });
        }}
      />
      {isTyping && (
        <TextInput
          aria-label={t("{0} のモデルの名前", label)}
          className="ai-call-model"
          error={toAiSettings(draft, models) === undefined && t("この名前は使えません。")}
          placeholder={modelExamples[kind]}
          size={size}
          value={model}
          onChange={({ currentTarget: { value } }) => {
            onDraft({ effort, isTyping, model: value, storedModel });
          }}
        />
      )}
    </>
  );
}
