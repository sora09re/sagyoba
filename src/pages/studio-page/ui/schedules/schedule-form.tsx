import { Button, Group, Text, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";
import type { ScheduleDraft } from "#shared/schedules.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { ScheduleAiFields } from "./schedule-ai-fields";
import { scheduleTemplates, toScheduleDraft, type ScheduleInput } from "./schedule-draft";
import { ScheduleLimit } from "./schedule-limit";
import { ScheduleTimeFields } from "./schedule-time-fields";

type ScheduleFormProps = {
  readonly calls: Pick<AiCalls, "kinds" | "models">;
  readonly initial: ScheduleInput;
  /** 上限に達していて、この予定を足せない。 */
  readonly isFull: boolean;
  readonly isNew: boolean;
  readonly onCancel: () => void;
  readonly onSave: (schedule: ScheduleDraft) => void;
};

/** 予定を作るか、直す。 */
export function ScheduleForm({
  calls,
  initial,
  isFull,
  isNew,
  onCancel,
  onSave,
}: ScheduleFormProps) {
  const [input, setInput] = useState(initial);
  const change = (changes: Partial<ScheduleInput>) => {
    setInput((current) => Object.assign({}, current, changes));
  };
  const draft = toScheduleDraft(input, calls.models);
  return (
    <form
      className="schedule-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (isFull) return;
        // 書いているあいだに、1回だけの時刻が過ぎることがある。過ぎていれば、描き直して理由を出す。
        const latest = toScheduleDraft(input, calls.models);
        if (latest === undefined) change({});
        else onSave(latest);
      }}
    >
      {isNew && <Templates onChoose={change} />}
      <TextInput
        data-autofocus
        label={t("予定の名前")}
        maxLength={80}
        value={input.title}
        onChange={({ currentTarget: { value } }) => {
          change({ title: value });
        }}
      />
      <Textarea
        autosize
        description={t(
          "AI に読んでほしいものと、作ってほしいものを書いてください。AI はこの PC のファイルを読めます。読んだ内容は、使用する AI のサービスに送信されます。",
        )}
        label={t("依頼内容")}
        maxLength={10_000}
        maxRows={12}
        minRows={4}
        value={input.prompt}
        onChange={({ currentTarget: { value } }) => {
          change({ prompt: value });
        }}
      />
      <ScheduleTimeFields input={input} onChange={change} />
      <ScheduleAiFields calls={calls} input={input} onChange={change} />
      {isFull && <ScheduleLimit />}
      <Group gap="xs" justify="flex-end">
        <Button variant="default" onClick={onCancel}>
          {t("キャンセル")}
        </Button>
        <Button disabled={draft === undefined || isFull} type="submit">
          {t("保存する")}
        </Button>
      </Group>
    </form>
  );
}

function Templates({ onChoose }: { readonly onChoose: (changes: Partial<ScheduleInput>) => void }) {
  return (
    <div>
      <Text mb={6} size="sm">
        {t("テンプレートから始める")}
      </Text>
      <Group gap="xs">
        {scheduleTemplates.map((template) => (
          <Button
            key={template.title}
            size="compact-sm"
            variant="default"
            onClick={() => {
              onChoose(template);
            }}
          >
            {template.title}
          </Button>
        ))}
      </Group>
    </div>
  );
}
