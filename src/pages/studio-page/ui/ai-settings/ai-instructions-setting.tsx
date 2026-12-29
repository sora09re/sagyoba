import { Button, Textarea } from "@mantine/core";
import { AiInstructionsSchema, type AiInstructions } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";

export type AiInstructionsSettingProps = {
  readonly instructions: AiInstructions;
  readonly onChangeInstructions: (instructions: AiInstructions) => void;
};

type AiInstructionsFormProps = AiInstructionsSettingProps & {
  /** 書きかけの文。まだ書き換えていなければ undefined。 */
  readonly draft: string | undefined;
  readonly onDraft: (draft: string) => void;
};

/** コメントのたびに AI へ渡す指示。 */
export function AiInstructionsSetting({
  draft,
  instructions,
  onChangeInstructions,
  onDraft,
}: AiInstructionsFormProps) {
  const text = draft ?? instructions;
  return (
    <form
      className="ai-folder-form"
      onSubmit={(event) => {
        event.preventDefault();
        onChangeInstructions(AiInstructionsSchema.parse(text));
      }}
    >
      <Textarea
        autosize
        description={t(
          "コメントのたびに、この指示も AI に渡します。使ってほしいスキルの名前も書けます。今開いているフォルダだけに適用されます。",
        )}
        label={t("AI への指示")}
        maxLength={10_000}
        maxRows={8}
        minRows={3}
        placeholder={t("例: 結論から短く答えて")}
        size="xs"
        value={text}
        onChange={(event) => {
          onDraft(event.currentTarget.value);
        }}
      />
      <Button disabled={text.trim() === instructions} size="xs" type="submit" variant="default">
        {t("保存する")}
      </Button>
    </form>
  );
}
