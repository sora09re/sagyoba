import { useEffect, type RefObject } from "react";
import { htmlPressEvent } from "../quotes/quote-events";
import { isPhone } from "../../../../shared/ui/layout";

/** これより動いたら、押したのではなく、図を動かしたか文を選んだとみなす。 */
const dragDistance = 5;
/** これより長く触れたら、押したのではなく、文を選んだとみなす。 */
const tapMilliseconds = 500;

/**
 * スマホで、吹き出しの外を押したら知らせる。広い画面では、会話を開いたまま図やノートを直せるよう、知らせない。
 * 書きかけの文か、添えた画像があるときは、消えないよう知らせない。
 * 印や一覧のボタンは、それぞれの動きがあるので外とみなさない。
 */
export function usePressOutside(
  cardRef: RefObject<HTMLElement | null>,
  onPressOutside: () => void,
): void {
  useEffect(() => {
    let start = { at: 0, x: 0, y: 0 };
    const rememberStart = ({ clientX, clientY, timeStamp }: PointerEvent) => {
      start = { at: timeStamp, x: clientX, y: clientY };
    };
    const press = () => {
      if (!isPhone()) return;
      if (!hasDraft(cardRef.current)) onPressOutside();
    };
    const handleClick = ({ clientX, clientY, detail, target }: MouseEvent) => {
      const isDragged = Math.hypot(clientX - start.x, clientY - start.y) > dragDistance;
      // detail が 0 のものは、キーボードで押したボタン。
      if (detail !== 0 && !isDragged && !isCommentPart(target)) press();
    };
    /** 指で書く所を押したら、閉じるだけにする。そのままだと書く所にフォーカスが移り、キーボードが出る。 */
    const handleTouchEnd = (event: TouchEvent) => {
      const [touch] = event.changedTouches;
      const isTap =
        event.touches.length === 0 &&
        event.timeStamp - start.at < tapMilliseconds &&
        Math.hypot(touch.clientX - start.x, touch.clientY - start.y) <= dragDistance;
      if (!isTap || !isPhone() || !isWritingPlace(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      press();
    };
    // 図が途中で止めるクリックにも気づき、押した先で別の会話が開く前に閉じるよう、先に受け取る。
    window.addEventListener("pointerdown", rememberStart, true);
    window.addEventListener("click", handleClick, true);
    window.addEventListener("touchend", handleTouchEnd, { capture: true, passive: false });
    window.addEventListener(htmlPressEvent, press, true);
    return () => {
      window.removeEventListener("pointerdown", rememberStart, true);
      window.removeEventListener("click", handleClick, true);
      window.removeEventListener("touchend", handleTouchEnd, true);
      window.removeEventListener(htmlPressEvent, press, true);
    };
  }, [cardRef, onPressOutside]);
}

/** 書きかけの文か、送る前の画像があるか。 */
function hasDraft(card: HTMLElement | null): boolean {
  if (card === null) return false;
  const text =
    card.querySelector<HTMLTextAreaElement>("textarea:not(.commit-textarea-input)")?.value ?? "";
  return text.trim() !== "" || card.querySelector(".comment-draft-images") !== null;
}

/** 文字を書く所か。別の会話を開く印と、吹き出しの中は除く。 */
function isWritingPlace(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !isCommentPart(target) &&
    target.closest("[contenteditable=true], input, textarea") !== null &&
    target.closest(".note-comment-button") === null
  );
}

/** リアクションの選択肢は、吹き出しの外（data-portal）に描かれる。 */
function isCommentPart(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(".comment-layer, .comment-pin, [data-portal]") !== null
  );
}
