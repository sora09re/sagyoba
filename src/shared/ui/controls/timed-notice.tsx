import { Button } from "@mantine/core";
import { useDocumentVisibility } from "@mantine/hooks";
import { useEffect, useEffectEvent, useState } from "react";
import { DismissibleNotice } from "./dismissible-notice";

const noticeMilliseconds = 8000;

type TimedNoticeProps = {
  readonly actionLabel: string;
  readonly message: string;
  readonly onAction: () => void;
  readonly onExpire: () => void;
};

/**
 * しばらくすると消える、ボタンつきの知らせ。ボタンにマウスを乗せているか、フォーカスがあるあいだは残す。
 * 画面を見ていないあいだに消えないよう、ほかのタブを見ているあいだも残す。
 */
export function TimedNotice({ actionLabel, message, onAction, onExpire }: TimedNoticeProps) {
  const [isHeld, setIsHeld] = useState(false);
  const isHidden = useDocumentVisibility() === "hidden";
  const expire = useEffectEvent(onExpire);
  const hold = () => {
    setIsHeld(true);
  };
  const release = () => {
    setIsHeld(false);
  };

  useEffect(() => {
    const timer =
      isHeld || isHidden
        ? undefined
        : setTimeout(() => {
            expire();
          }, noticeMilliseconds);
    return () => {
      clearTimeout(timer);
    };
  }, [isHeld, isHidden]);

  return (
    <DismissibleNotice onDismiss={onExpire}>
      <span className="deleted-diagram-title">{message}</span>
      <Button
        size="xs"
        variant="default"
        onBlur={release}
        onClick={onAction}
        onFocus={hold}
        onMouseEnter={hold}
        onMouseLeave={release}
      >
        {actionLabel}
      </Button>
    </DismissibleNotice>
  );
}
