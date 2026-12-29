import { NativeSelect } from "@mantine/core";
import { aiLabels, type AiKind } from "#shared/ai-settings.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { readAiSettings } from "../../model/workspace/ai-settings";
import { toAiSettingsDraft } from "../../model/workspace/ai-settings-draft";
import { AiSettingsFields } from "../ai-settings/ai-settings-fields";
import type { ScheduleInput } from "./schedule-draft";

type ScheduleAiFieldsProps = {
  readonly calls: Pick<AiCalls, "kinds" | "models">;
  readonly input: ScheduleInput;
  readonly onChange: (changes: Partial<ScheduleInput>) => void;
};

/** 予定で使う AI と、その設定。 */
export function ScheduleAiFields({
  calls: { kinds, models },
  input: { ai, kind },
  onChange,
}: ScheduleAiFieldsProps) {
  // 今はこの PC にない AI を選んでいても、消さずに見せる。
  const choices: readonly AiKind[] = kinds.includes(kind) ? kinds : [kind, ...kinds];
  return (
    <div className="schedule-fields">
      <NativeSelect
        data={choices.map((choice) => ({ label: aiLabels[choice], value: choice }))}
        label={t("使う AI")}
        size="sm"
        value={kind}
        onChange={({ currentTarget: { value } }) => {
          const chosen = choices.find((choice) => choice === value) ?? kind;
          onChange({ ai: toAiSettingsDraft(readAiSettings(chosen)), kind: chosen });
        }}
      />
      <AiSettingsFields
        draft={ai}
        kind={kind}
        models={models[kind]}
        size="sm"
        onDraft={(draft) => {
          onChange({ ai: draft });
        }}
      />
    </div>
  );
}
