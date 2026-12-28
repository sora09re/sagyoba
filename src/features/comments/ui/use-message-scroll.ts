import { useEffect, type RefObject } from "react";

/** これより下に残りがなければ、一番下まで読んでいるとみなす。 */
const endGap = 24;
const gapAboveMessage = 8;

/**
 * 会話を、読み始める発言（firstIndex 番目）の頭から見せる。長い発言でも、上に戻らずに読める。
 * 自分が書いたときと、一番下まで読んでいるあいだに返事が届いたときは、その発言の頭へ動かす。
 * 途中を読んでいるあいだは、返事が届いても動かさない。
 */
export function useMessageScroll(
  messagesRef: RefObject<HTMLElement | null>,
  firstIndex: number,
): void {
  useEffect(() => {
    const messages = messagesRef.current;
    const card = messages?.closest(".comment-card-body, .chat-note-messages");
    if (!messages || !card) return () => {};
    let known = new Set<Element>();
    let isAtEnd = false;
    let lastTop = 0;
    const remember = () => {
      lastTop = card.scrollTop;
      isAtEnd = card.scrollHeight - card.scrollTop - card.clientHeight < endGap;
    };
    // 自分で動かした通知は、次の発言が増えた後に届くことがある。増えた高さで測り直さない。
    const handleScroll = () => {
      if (card.scrollTop !== lastTop) remember();
    };
    const follow = () => {
      const shown = [...messages.children];
      const added = shown.filter((message) => !known.has(message));
      const target = known.size === 0 ? shown[firstIndex] : findNext(added, isAtEnd);
      known = new Set(shown);
      if (target !== undefined) scrollToStart(card, target);
      // キーボードが出て狭くなっても、一番下を見せ続ける。
      else if (isAtEnd) card.scrollTop = card.scrollHeight;
      remember();
    };
    const observer = new ResizeObserver(follow);
    observer.observe(messages);
    observer.observe(card);
    card.addEventListener("scroll", handleScroll);
    return () => {
      observer.disconnect();
      card.removeEventListener("scroll", handleScroll);
    };
  }, [messagesRef, firstIndex]);
}

/** 増えた発言のうち、次に見せるもの。 */
function findNext(added: readonly Element[], isAtEnd: boolean): Element | undefined {
  const written = added.findLast((message) => message.matches('[data-by="user"]'));
  return written ?? (isAtEnd ? added[0] : undefined);
}

function scrollToStart(card: Element, message: Element): void {
  const { top } = card.getBoundingClientRect();
  card.scrollTop += message.getBoundingClientRect().top - top - gapAboveMessage;
}
