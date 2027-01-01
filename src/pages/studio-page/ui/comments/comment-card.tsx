import { t } from "../../../../shared/lib/i18n";
import { ActionIcon } from "@mantine/core";
import { GripVertical, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CardResizeHandle } from "./card-resize-handle";
import { readCardWidth } from "./card-width";
import { useCardDrag } from "./use-card-drag";
import type { CardLayout } from "./use-card-props";
import { useKeyboardHeight } from "./use-keyboard-height";
import { usePressOutside } from "./use-press-outside";

declare module "react" {
  interface CSSProperties {
    readonly "--comment-card-chosen-height"?: string | undefined;
    readonly "--comment-card-width"?: string;
  }
}

type CommentCardProps = {
  /** 題名の横の、閉じるボタンの前に並べるボタン。 */
  readonly actions?: ReactNode;
  /** 付いて動く要素の ID。なければ、道具のそばに出す。 */
  readonly anchorId: string | undefined;
  /** 題名の下に出し、中身と一緒にスクロールさせないもの。 */
  readonly banner?: ReactNode;
  readonly children: ReactNode;
  readonly layout: CardLayout | undefined;
  readonly onArrange: (layout: CardLayout) => void;
  readonly onClose: () => void;
  readonly title: string;
};

export function CommentCard({
  actions,
  anchorId,
  banner,
  children,
  layout,
  onArrange,
  onClose,
  title,
}: CommentCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(readCardWidth);
  const chosenHeight = layout?.chosenHeight;
  const style = {
    "--comment-card-chosen-height": chosenHeight === undefined ? undefined : `${chosenHeight}px`,
    "--comment-card-width": `${width}px`,
  };
  const dragHandlers = useCardDrag({
    cardRef,
    isMoved: layout !== undefined,
    onMove: (place) => {
      onArrange({ chosenHeight, place });
    },
  });
  usePressOutside(cardRef, onClose);
  useKeyboardHeight(cardRef);
  return (
    <section
      ref={cardRef}
      aria-label={t("コメント: {0}", title)}
      className="comment-card"
      data-anchor={anchorId}
      data-follow="card"
      data-place-x={layout?.place.x}
      data-place-y={layout?.place.y}
      style={style}
    >
      <header className="comment-card-header" {...dragHandlers}>
        <span
          aria-hidden="true"
          className="comment-card-grip"
          title={t("引くと動かせます。閉じると元の位置に戻ります。")}
        >
          <GripVertical size={14} />
        </span>
        <h3 className="comment-card-title">{title}</h3>
        {actions}
        <ActionIcon
          aria-label={t("コメントを閉じる")}
          color="gray"
          size={32}
          variant="subtle"
          onClick={onClose}
        >
          <X size={16} />
        </ActionIcon>
      </header>
      {banner}
      <CardResizeHandle
        cardRef={cardRef}
        layout={layout}
        onArrange={onArrange}
        onResizeWidth={setWidth}
      />
      <div className="comment-card-body">{children}</div>
    </section>
  );
}
