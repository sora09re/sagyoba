import { t } from "../../../../shared/lib/i18n";
import { use, useRef, useState } from "react";
import { Button, useComputedColorScheme } from "@mantine/core";
import type { HtmlDocument } from "../../../../entities/flowchart";
import { SendCommentContext } from "../comments/start-comment-context";
import { openLink } from "../../../../shared/ui/controls";
import { announceHtmlPress, announceQuoteChange } from "../quotes/quote-events";
import { AnswerDraft } from "./answer-draft";
import { hasControls, toAnswerText } from "./html-answers";
import { toSafeHtml } from "./safe-html";
import { useHtmlAnswers, type HtmlAnswers } from "./use-html-answers";
import "../comments/comments.css";
import "./html-document.css";

type HtmlDocumentViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: HtmlDocument;
  readonly onOpenFile: (name: string) => boolean;
};

/** AI が作った HTML を出す。JavaScript は動かさず、この画面のほかの所にも触らせない。 */
export function HtmlDocumentView({ answers, document, onOpenFile }: HtmlDocumentViewProps) {
  const colorScheme = useComputedColorScheme("light", { getInitialValueInEffect: false });
  const sendComment = use(SendCommentContext);
  /** 今の枠の中身。AI が直すと、新しいものに替わる。 */
  const [shownPage, setShownPage] = useState<Document>();
  useHtmlAnswers(shownPage, answers);
  /** 送る前に見せている回答。 */
  const [draft, setDraft] = useState<string>();
  const scrollRef = useRef({ left: 0, top: 0 });
  const { hasBlockedParts, html } = toSafeHtml(document.text);

  const follow = (frame: HTMLIFrameElement) => {
    const page = frame.contentDocument;
    if (page === null) return;
    setShownPage(page);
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
    <section aria-label={document.title} className="app-panel html-document">
      <div className="html-document-bar">
        {hasBlockedParts && (
          <p>
            {t(
              "JavaScript と、外から読み込む部品は動きません。CSS で書き直すよう AI に伝えてください。",
            )}
          </p>
        )}
        {shownPage !== undefined && hasControls(shownPage) && (
          <Button
            disabled={sendComment === undefined}
            size="compact-sm"
            onClick={() => {
              setDraft(toAnswerText(shownPage));
            }}
          >
            {t("回答を AI に送る")}
          </Button>
        )}
      </div>
      {draft !== undefined && (
        <AnswerDraft
          text={draft}
          onClose={() => {
            setDraft(undefined);
          }}
          onSend={sendComment}
        />
      )}
      <iframe
        sandbox="allow-same-origin"
        srcDoc={html}
        style={{ colorScheme }}
        title={document.title}
        onLoad={(event) => {
          follow(event.currentTarget);
        }}
      />
    </section>
  );
}

/** 枠の中の操作を、画面のほかの所と同じように使えるようにする。 */
function listenToPage(
  frame: HTMLIFrameElement,
  page: Document,
  {
    onOpenFile,
    onScroll,
  }: Pick<HtmlDocumentViewProps, "onOpenFile"> & {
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
