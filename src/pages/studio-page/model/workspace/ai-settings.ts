import { AiSettingsSchema, type AiKind, type AiSettings } from "#shared/ai-settings.ts";
import { parseJson } from "#shared/values.ts";

const toStorageKey = (kind: AiKind) => `sagyoba.ai-settings.${kind}`;

/** 前に選んだ、モデルと考える深さ。次に呼ぶときの、はじめの値にする。 */
export function readAiSettings(kind: AiKind): AiSettings {
  try {
    const stored = window.localStorage.getItem(toStorageKey(kind));
    return AiSettingsSchema.safeParse(parseJson(stored)).data ?? {};
  } catch {
    return {};
  }
}

export function writeAiSettings(kind: AiKind, settings: AiSettings): void {
  try {
    window.localStorage.setItem(toStorageKey(kind), JSON.stringify(settings));
  } catch {
    // 残せなくても、呼ぶことはできる。
  }
}
