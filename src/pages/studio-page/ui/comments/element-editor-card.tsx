import { ActionIcon } from "@mantine/core";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { t } from "../../../../shared/lib/i18n";
import { focusTextEnd } from "../../../../shared/lib/keyboard";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { useKeyboardHeight } from "./use-keyboard-height";
import { usePressOutside } from "./use-press-outside";

/** 図の上で選んでいる要素と、その編集の欄。 */
export type ElementEditor = { readonly fields: ReactNode; readonly id: string };

type ElementEditorCardProps = {
  readonly editor: ElementEditor;
  readonly onClose: () => void;
};

/** 選んだ要素の編集の吹き出し。開いたまま別の要素を選ぶと、その要素の欄に替わる。 */
export function ElementEditorCard({ editor: { fields, id }, onClose }: ElementEditorCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  usePressOutside(cardRef, onClose);
  useKeyboardHeight(cardRef);
  useEffect(() => {
    // 指で使う画面では、キーボードが出て図が隠れるので、欄を押すまで待つ。
    if (isTouchScreen()) return;
    focusTextEnd(
      cardRef.current?.querySelector<HTMLElement>(
        ":is(input, textarea):not([readonly], [disabled])",
      ),
    );
  }, []);
  return (
    <section
      ref={cardRef}
      aria-label={t("選んだものの編集")}
      className="comment-card element-editor"
      data-anchor={id}
      data-follow="card"
    >
      <div className="element-editor-close">
        <ActionIcon
          aria-label={t("編集を閉じる")}
          color="gray"
          title={t("編集を閉じる")}
          variant="subtle"
          onClick={onClose}
        >
          <X size={16} />
        </ActionIcon>
      </div>
      <div className="tool-section">{fields}</div>
    </section>
  );
}
