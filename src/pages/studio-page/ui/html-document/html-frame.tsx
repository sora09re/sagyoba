import { useLayoutEffect, useRef } from "react";
import { useComputedColorScheme } from "@mantine/core";
import { openLink } from "../common/file-link";
import { announceHtmlPress, announceQuoteChange } from "../quotes/quote-events";
import { matchTone } from "./page-tone";

type HtmlFrameProps = {
  readonly html: string;
  readonly onLoad: (page: Document) => void;
  readonly onOpenFile: (name: string) => boolean;
  /** onLoad で渡した、今の枠の中身。 */
  readonly shownPage: Document | undefined;
  readonly title: string;
};

/** HTML を出す枠。画面の配色に合わせ、読み直しても読んでいた所に戻す。 */
export function HtmlFrame({ html, onLoad, onOpenFile, shownPage, title }: HtmlFrameProps) {
  const scrollRef = useRef({ left: 0, top: 0 });
  const colorScheme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  useLayoutEffect(() => {
    if (shownPage !== undefined) matchTone(shownPage, colorScheme);
  }, [colorScheme, shownPage]);

  const follow = (frame: HTMLIFrameElement) => {
    const page = frame.contentDocument;
    if (page === null) return;
    onLoad(page);
    listenToPage(frame, page, {
      onOpenFile,
      onScroll: (position) => {
        scrollRef.current = position;
      },
    });
    // AI が直すと読み直すので、読んでいた所に戻す。
    frame.contentWindow?.scrollTo({ ...scrollRef.current, behavior: "instant" });
    announceQuoteChange(frame);
  };

  return (
    <iframe
      sandbox="allow-same-origin"
      srcDoc={html}
      style={{ colorScheme }}
      title={title}
      onLoad={(event) => {
        follow(event.currentTarget);
      }}
    />
  );
}

/** 枠の中の操作を、画面のほかの所と同じように使えるようにする。 */
function listenToPage(
  frame: HTMLIFrameElement,
  page: Document,
  {
    onOpenFile,
    onScroll,
  }: Pick<HtmlFrameProps, "onOpenFile"> & {
    readonly onScroll: (position: { readonly left: number; readonly top: number }) => void;
  },
) {
  const change = () => {
    announceQuoteChange(frame);
  };
  page.addEventListener("click", (event) => {
    const link = findLink(page, event.target);
    if (link === undefined) {
      announceHtmlPress(frame, event);
      return;
    }
    // 枠の中では別のページを開かない。
    event.preventDefault();
    if (link.startsWith("#")) scrollToId(page, link.slice(1));
    else openLink(link, onOpenFile);
  });
  page.addEventListener("keydown", (event) => {
    forwardKey(frame, event);
  });
  page.addEventListener("pointerup", change);
  page.addEventListener("keyup", change);
  page.addEventListener("selectionchange", () => {
    if (page.getSelection()?.isCollapsed !== false) change();
  });
  page.addEventListener("scroll", () => {
    const { scrollX: left = 0, scrollY: top = 0 } = frame.contentWindow ?? {};
    onScroll({ left, top });
    change();
  });
}

/** 枠の中の要素は、別の画面の Element なので、その画面のもので見分ける。 */
function findLink(page: Document, target: EventTarget | null): string | undefined {
  const view = page.defaultView;
  if (view === null || !(target instanceof view.Element)) return undefined;
  return target.closest("a[href]")?.getAttribute("href") ?? undefined;
}

function scrollToId(page: Document, hash: string) {
  let id = hash;
  try {
    id = decodeURIComponent(hash);
  } catch {
    // 読めなければ、書いてあるまま探す。
  }
  page.querySelector(`#${id}`)?.scrollIntoView();
}

/** 入力欄に書いている文字を、画面のキーの操作と取り違えない。 */
function isWriting(target: EventTarget | null): boolean {
  const { localName, type } = (target ?? {}) as Partial<HTMLInputElement>;
  if (localName === "input") return type !== "checkbox" && type !== "radio";
  return localName === "select" || localName === "textarea";
}

/** 枠の中にいても、コメントを始めるキーを使えるようにする。 */
function forwardKey(frame: HTMLIFrameElement, event: KeyboardEvent) {
  if (isWriting(event.target)) return;
  const { altKey, code, ctrlKey, key, metaKey, shiftKey } = event;
  const isHandled = !frame.dispatchEvent(
    new KeyboardEvent("keydown", {
      altKey,
      bubbles: true,
      cancelable: true,
      code,
      ctrlKey,
      key,
      metaKey,
      shiftKey,
    }),
  );
  if (isHandled) event.preventDefault();
}
