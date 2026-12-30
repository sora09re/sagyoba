import { Button } from "@mantine/core";
import { Bot } from "lucide-react";
import { useState } from "react";
import { aiLabels, type AiKind, type AiSettings } from "#shared/ai-settings.ts";
import type { AiModelChoice } from "#shared/ai-settings.ts";
import { t } from "../../../shared/lib/i18n";
import { readAiSettings, writeAiSettings } from "../model/ai-settings";
import { toAiSettings, toAiSettingsDraft } from "../model/ai-settings-draft";
import { AiSettingsFields } from "./ai-settings-fields";

type CallAiFormProps = {
  readonly sameKindCount: number;
  /** 上限まで呼んでいるので、もう呼べない。 */
  readonly isFull: boolean;
  readonly kind: AiKind;
  /** モデルの候補。 */
  readonly models: readonly AiModelChoice[];
  readonly onCall: (settings: AiSettings) => void;
};

/** モデルと考える深さを選んで、AI を呼ぶ。 */
export function CallAiForm({ sameKindCount, isFull, kind, models, onCall }: CallAiFormProps) {
  const [draft, setDraft] = useState(() => toAiSettingsDraft(readAiSettings(kind)));
  const settings = toAiSettings(draft, models);
  const [sameKindCountWhenCalled, setSameKindCountWhenCalled] = useState<number>();
  if (
    sameKindCountWhenCalled !== undefined &&
    (isFull || sameKindCountWhenCalled !== sameKindCount)
  ) {
    setSameKindCountWhenCalled(undefined);
  }
  return (
    <form
      className="ai-call-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (isFull || settings === undefined) return;
        writeAiSettings(kind, settings);
        setSameKindCountWhenCalled(sameKindCount);
        onCall(settings);
      }}
    >
      <AiSettingsFields draft={draft} kind={kind} models={models} size="xs" onDraft={setDraft} />
      <Button
        disabled={isFull || settings === undefined}
        leftSection={<Bot size={14} />}
        loading={sameKindCountWhenCalled !== undefined}
        size="xs"
        type="submit"
      >
        {t("{0} を呼ぶ", aiLabels[kind])}
      </Button>
    </form>
  );
}
