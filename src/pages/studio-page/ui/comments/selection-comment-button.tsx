import { t } from "../../../../shared/lib/i18n";
import { Button } from "@mantine/core";
import { MessageSquarePlus } from "lucide-react";
import type { RefObject } from "react";
import type { ShownSelection } from "../../../../shared/ui/comment-ports";

const gap = 8;
const size = { height: 28, width: 112 };

/** 選んだ文のすぐ下に出す、コメントのボタン。 */
export function SelectionCommentButton({
  onStart,
  selection,
  surfaceRef,
}: {
  readonly onStart: () => void;
  readonly selection: ShownSelection;
  readonly surfaceRef: RefObject<HTMLElement | null>;
}) {
  return (
    <Button
      ref={(button) => {
        const surface = surfaceRef.current?.getBoundingClientRect();
        if (button === null || surface === undefined) return;
        const below = selection.bottom - surface.top + gap;
        const top =
          below + size.height + gap <= surface.height
            ? below
            : selection.top - surface.top - size.height - gap;
        const left = Math.min(selection.x - surface.left, surface.width - size.width - gap);
        button.style.translate = `${Math.max(gap, left)}px ${Math.max(gap, top)}px`;
      }}
      aria-label={t("選んだ文にコメントする")}
      className="comment-on-selection"
      leftSection={<MessageSquarePlus size={14} />}
      size="compact-sm"
      title={t("選んだ文にコメントする（⌘/Ctrl+Option/Alt+M）")}
      onClick={onStart}
      onMouseDown={(event) => {
        // 選んだ文を、選んだままにする。
        event.preventDefault();
      }}
    >
      {t("コメント")}
    </Button>
  );
}
