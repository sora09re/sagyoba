import { useRef, useState } from "react";
import { flushSync } from "react-dom";

const timing = { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };

/** 高さをそろえたカードを開いて、全文を見せる。もう一度で、元の高さに戻す。 */
export function useCardOpening() {
  const [isOpen, setIsOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation>(undefined);

  const toggle = () => {
    const card = cardRef.current;
    if (card === null) return;
    // 動いている途中で押されたら、その途中の高さから動かす。
    const from = card.getBoundingClientRect().height;
    animationRef.current?.cancel();
    // 開いた後の高さは、描き直さないと分からない。
    flushSync(() => {
      setIsOpen(!isOpen);
    });
    const to = card.getBoundingClientRect().height;
    if (from === to) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (!isOpen) card.scrollIntoView({ block: "nearest" });
      return;
    }
    const animation = card.animate({ height: [`${from}px`, `${to}px`] }, timing);
    // 列の下の端で開いても、続きが隠れたままにならないようにする。
    animation.addEventListener("finish", () => {
      if (!isOpen) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    animationRef.current = animation;
  };
  return { cardRef, isOpen, toggle };
}
