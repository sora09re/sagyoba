import { t } from "../../lib/i18n";

export type StateDropHint =
  | { readonly kind: "blocked"; readonly brokenTransitionCount: number }
  | { readonly kind: "enter"; readonly label: string };

type ClientPoint = {
  readonly x: number;
  readonly y: number;
};

export type StateDropHintState = {
  readonly hint: StateDropHint;
  readonly clientPointer: ClientPoint;
};

export function toHintMessage(hint: StateDropHint): string {
  if (hint.kind === "enter") return t("「{0}」に入る", hint.label);
  return t("入れません：遷移が{0}件、Mermaid で書けなくなります", hint.brokenTransitionCount);
}
