import type { AiSettings } from "#shared/ai-settings.ts";
import type { AiModelChoice } from "#shared/ai-settings.ts";
import { AiModelSchema } from "#shared/values.ts";
import { toEfforts } from "./ai-efforts";

/** 選んでいる途中のモデルと考える深さ。 */
export type AiSettingsDraft = {
  readonly effort: string;
  /** 候補にない名前を、下の欄に入力しているか。 */
  readonly isTyping: boolean;
  readonly model: string;
  /** 前に選んだモデル。候補になくても、選べるようにする。 */
  readonly storedModel: string;
};

export function toAiSettingsDraft({ effort, model }: AiSettings): AiSettingsDraft {
  return { effort: effort ?? "", isTyping: false, model: model ?? "", storedModel: model ?? "" };
}

/** 選んだ設定。モデルの名前が使えなければ undefined。 */
export function toAiSettings(
  { effort, model }: AiSettingsDraft,
  models: readonly AiModelChoice[],
): AiSettings | undefined {
  const typedModel = AiModelSchema.safeParse(model).data;
  if (model.trim() !== "" && typedModel === undefined) return undefined;
  // 選んだモデルで使えない深さは外す。使えるモデルに戻すと、元の深さに戻る。
  return {
    effort: toEfforts(models, typedModel).find((choice) => choice === effort),
    model: typedModel,
  };
}
