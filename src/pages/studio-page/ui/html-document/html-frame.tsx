import { useLayoutEffect, useRef, useState } from "react";
import { useComputedColorScheme } from "@mantine/core";
import { openLink } from "../common/file-link";
import { announceHtmlPress, announceQuoteChange } from "../quotes/quote-events";
import { matchTone } from "./page-tone";

type HtmlFrameProps = {
  readonly html: string;
  readonly onLoad: (page: Document) => void;
  readonly onOpenFile: (name: string) => boolean;
  readonly title: string;
};

export function HtmlFrame({ html, onLoad, onOpenFile, title }: HtmlFrameProps) {
  const [loadedPage, setLoadedPage] = useState<Document>();
  const scrollRef = useRef({ left: 0, top: 0 });
  const colorScheme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  useLayoutEffect(
    () => (loadedPage === undefined ? undefined : matchTone(loadedPage, colorScheme)),
    [colorScheme, loadedPage],
  );

  const restoreScroll = (frame: HTMLIFrameElement) => {
    frame.contentWindow?.scrollTo({ ...scrollRef.current, behavior: "instant" });
  };

  const connectPage = (frame: HTMLIFrameElement) => {
    const page = frame.contentDocument;
    if (page === null) return;
    setLoadedPage(page);
    onLoad(page);
    listenToPage(frame, page, {
      onOpenFile,
      onScroll: (position) => {
        scrollRef.current = position;
      },
    });
    restoreScroll(frame);
    announceQuoteChange(frame);
  };

  return (
    <iframe
      sandbox="allow-same-origin"
      srcDoc={html}
      data-app-tone="pending"
      title={title}
      onLoad={(event) => {
        connectPage(event.currentTarget);
      }}
    />
  );
}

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
  page.querySelector(`#${decodeOrKeep(hash)}`)?.scrollIntoView();
}

function decodeOrKeep(hash: string): string {
  try {
    return decodeURIComponent(hash);
  } catch {
    return hash;
  }
}

function isWriting(target: EventTarget | null): boolean {
  const { localName, type } = (target ?? {}) as Partial<HTMLInputElement>;
  if (localName === "input") return type !== "checkbox" && type !== "radio";
  return localName === "select" || localName === "textarea";
}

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
