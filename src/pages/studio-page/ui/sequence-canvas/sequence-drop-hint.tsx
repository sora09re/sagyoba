import { t } from "../../../../shared/lib/i18n";
import type { ReactNode } from "react";
import type { ItemDropPreview } from "./sequence-canvas-drop";
import { toShrunk } from "./sequence-shrink";

/**
 * ドラッグで枠が変わるときと、ノートの置き場所が変わるときだけ、ポインターのそばに出す案内。
 */
export function DropHint({
  drop,
  notePosition,
  pointer,
}: {
  readonly drop: ItemDropPreview | undefined;
  /** ノートを離すと置かれる場所（例: API の右）。変わらないときは undefined。 */
  readonly notePosition: string | undefined;
  readonly pointer: { readonly x: number; readonly y: number } | undefined;
}): ReactNode {
  if (pointer === undefined) {
    return undefined;
  }

  if (drop?.hint === undefined) {
    return notePosition === undefined ? undefined : (
      <output
        className="sequence-drop-hint"
        data-kind="enter"
        style={{ left: toShrunk(pointer.x, 16), top: toShrunk(pointer.y, 18) }}
      >
        <span>{t("{0}に置く", notePosition)}</span>
      </output>
    );
  }

  return (
    <output
      className="sequence-drop-hint"
      data-kind={drop.hint.kind}
      style={{ left: toShrunk(pointer.x, 16), top: toShrunk(pointer.y, 18) }}
    >
      <span>
        {drop.hint.kind === "enter"
          ? t("「{0}」に入る", drop.hint.label)
          : t("「{0}」から出る", drop.hint.label)}
        {notePosition === undefined ? "" : t("・{0}に置く", notePosition)}
      </span>
      <span className="sequence-drop-hint-sub">{t("⌥ を押すと枠を変えずに並べ替え")}</span>
    </output>
  );
}
