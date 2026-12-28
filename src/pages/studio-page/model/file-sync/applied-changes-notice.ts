import type { FlowchartChanges } from "@/entities/flowchart";

const noticeMilliseconds = 6000;

export type AppliedChanges = {
  readonly changes: FlowchartChanges;
  readonly id: string;
  /** 届いた後に図を編集した。「元に戻す」で戻るのは、届いた変更ではなく、その編集になる。 */
  readonly isEdited?: boolean;
};

/**
 * ファイルから届いた変更の知らせ。最後に届いた変更から数えて、しばらくすると消す。
 * ボタンを押そうとしているあいだに消えて、押せなくなることがないよう、hold のあいだは残す。
 */
export function createAppliedChangesNotice(onChange: (applied?: AppliedChanges) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isHeld = false;
  let shown: AppliedChanges | undefined;
  const close = () => {
    clearTimeout(timer);
    isHeld = false;
    shown = undefined;
    onChange();
  };
  const startTimer = () => {
    clearTimeout(timer);
    if (!isHeld) timer = setTimeout(close, noticeMilliseconds);
  };

  return {
    close,
    hold: () => {
      isHeld = true;
      clearTimeout(timer);
    },
    /** 届いた変更の後に図を編集した。ボタンが消えて release が届かないので、hold も終える。 */
    markEdited: (id: string) => {
      if (shown?.id !== id || shown.isEdited === true) return;
      shown = { ...shown, isEdited: true };
      onChange(shown);
      isHeld = false;
      startTimer();
    },
    release: () => {
      isHeld = false;
      startTimer();
    },
    show: (applied: AppliedChanges) => {
      shown = applied;
      onChange(applied);
      startTimer();
    },
  };
}
