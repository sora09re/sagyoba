import type { AiPresence } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";

export function toAiState(presence: readonly AiPresence[]): AiPresence["state"] | "none" {
  if (presence.some(({ state }) => state === "waiting")) return "waiting";
  return presence.length > 0 ? "working" : "none";
}

export function toAiLabel(presence: readonly AiPresence[]): string {
  const waiting = presence.filter(({ state }) => state === "waiting");
  if (waiting.length > 0) return t("{0} が待っています", toNames(waiting));
  return presence.length > 0 ? t("{0} が対応中です", toNames(presence)) : t("AI を接続");
}

/** 名前を付けずに待っている AI もいる。 */
function toNames(presence: readonly AiPresence[]): string {
  return presence.map(({ name }) => name ?? "AI").join(t("、"));
}
