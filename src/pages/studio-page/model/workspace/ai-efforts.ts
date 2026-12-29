import type { AiModelChoice } from "#shared/ai-settings.ts";
import type { AiEffort, AiModel } from "#shared/values.ts";

/**
 * 選んだモデルで使える、考える深さ。
 * どのモデルで動くか分からないときは、どのモデルでも使えるものだけにする。
 */
export function toEfforts(models: readonly AiModelChoice[], model?: AiModel): readonly AiEffort[] {
  const chosen = models.find(({ name }) => name === model);
  if (chosen !== undefined) return chosen.efforts;
  const [first, ...others] = models.filter(({ efforts }) => efforts.length > 0);
  return (first?.efforts ?? []).filter((effort) =>
    others.every(({ efforts }) => efforts.includes(effort)),
  );
}
