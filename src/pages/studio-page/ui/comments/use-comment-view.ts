import { useWindowEvent } from "@mantine/hooks";
import { use, useRef, useState, type RefObject } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import type { DiffLinesTarget } from "#shared/diff-lines.ts";
import type { CommentId } from "#shared/values.ts";
import { ActivePaneContext } from "../../model/active-pane-context";
import { closedCommentView, type CommentView } from "../../model/comments/comment-view";
import { toCommentTarget } from "../../model/comments/comment-targets";
import type { DiagramElements } from "../../model/diagram-elements";
import { findElementId, findElementIdAt } from "./comment-anchor";
import { isTypingKey } from "../../../../shared/lib/keyboard";

export type CommentControls = ReturnType<typeof useCommentView>;

const captureOptions = { capture: true };

type UseCommentViewInput = {
  readonly elements: DiagramElements;
  readonly isEnabled: boolean;
  /** 文を選んでいるときだけ、コメントを始められるか。 */
  readonly isQuoteNeeded: boolean;
  readonly onChangeView: (view: CommentView) => void;
  /** ノートで選んでいる文。図では undefined。 */
  readonly readQuote: (() => CommentTarget) | undefined;
  readonly surfaceRef: RefObject<HTMLElement | null>;
  readonly view: CommentView;
};

/** コメントと編集の画面の操作。C でコメントを始め、Escape で閉じる。 */
export function useCommentView({
  elements,
  isEnabled,
  isQuoteNeeded,
  onChangeView: setView,
  readQuote,
  surfaceRef,
  view,
}: UseCommentViewInput) {
  const [pressedId, setPressedId] = useState<string>();

  const isKnown = (id: string) => toCommentTarget(elements, id) !== undefined;
  const draftOn = (id: string | undefined) => {
    setView({ kind: "draft", on: id === undefined ? undefined : toCommentTarget(elements, id) });
  };
  /** 付ける所を選び始める。ノートでは、選んでいる文にすぐ付ける。 */
  const start = () => {
    if (readQuote === undefined) {
      setView({ hoveredId: undefined, kind: "picking" });
      return;
    }
    const on = readQuote();
    if (on !== undefined || !isQuoteNeeded) setView({ kind: "draft", on });
  };
  const close = () => {
    setView(closedCommentView);
  };

  /** キーボードで要素まで移動していれば、その要素に付ける。 */
  const startFromKeyboard = () => {
    const id = findFocusedId(surfaceRef.current);
    if (id !== undefined && isKnown(id)) draftOn(id);
    else start();
  };

  useSurfaceKeys({
    onEscape: () => {
      close();
      setPressedId(undefined);
    },
    onStart: isEnabled ? startFromKeyboard : undefined,
    surfaceRef,
  });

  return {
    /** 何も選んでいなくても、コメントを始められるか。 */
    canStartAnywhere: !isQuoteNeeded,
    close,
    hover: (point: { readonly x: number; readonly y: number }) => {
      const hoveredId = findElementIdAt(point, isKnown);
      if (view.kind === "picking" && view.hoveredId !== hoveredId)
        setView({ hoveredId, kind: "picking" });
    },
    openList: () => {
      setView({ kind: "list" });
    },
    openReview: () => {
      setView({ kind: "review" });
    },
    openThread: (id: CommentId, isFocusKept = false) => {
      setView({ id, isFocusKept, kind: "thread" });
    },
    /** 押した所の要素に付ける。何もない所なら、図の全体に付ける。 */
    pick: (point: { readonly x: number; readonly y: number }) => {
      draftOn(findElementIdAt(point, isKnown));
    },
    /** 図の要素を押した。そばにボタンを出す。何もない所なら隠す。 */
    press: (target: Element) => {
      const id = findElementId(target);
      setPressedId(id !== undefined && isKnown(id) ? id : undefined);
    },
    /** 最後に押した要素。消えた要素なら undefined。 */
    pressedId: pressedId !== undefined && isKnown(pressedId) ? pressedId : undefined,
    start,
    startEditing: () => {
      setView({ kind: "edit" });
    },
    startOn: draftOn,
    startOnLines: (on: DiffLinesTarget) => {
      setView({ kind: "draft", on });
    },
    view,
  };
}

/** Escape と、コメントを始めるキーを受け取る。 */
function useSurfaceKeys({
  onEscape,
  onStart,
  surfaceRef,
}: {
  readonly onEscape: () => void;
  readonly onStart: (() => void) | undefined;
  readonly surfaceRef: RefObject<HTMLElement | null>;
}) {
  const isActive = use(ActivePaneContext);
  // 開いている選択肢の一覧とメニューは、ここに届く前に閉じるので、先に見ておく。
  const isInOpenListRef = useRef(false);
  useWindowEvent(
    "keydown",
    ({ target }) => {
      isInOpenListRef.current =
        target instanceof Element &&
        (target.getAttribute("aria-expanded") === "true" || target.closest("[role=menu]") !== null);
    },
    captureOptions,
  );
  useWindowEvent("keydown", (event) => {
    if (event.defaultPrevented || isTypingKey(event)) return;
    if (!isKeyForSurface(event.target, surfaceRef.current, isActive)) return;
    // 選択肢の一覧やメニューを閉じる Escape では、吹き出しを閉じない。
    if (event.key === "Escape" && !isInOpenListRef.current) onEscape();
    if (onStart === undefined || !isStartKey(event)) return;
    event.preventDefault();
    onStart();
  });
}

function findFocusedId(surface: HTMLElement | null): string | undefined {
  const focused = document.activeElement;
  return focused !== null && surface?.contains(focused) === true
    ? findElementId(focused)
    : undefined;
}

/** 左右に並べたときは、キーを押した側だけが受け取る。どちらでもない所で押したら、最後に触った側。 */
function isKeyForSurface(
  target: EventTarget | null,
  surface: HTMLElement | null,
  isActive: boolean,
): boolean {
  const dialog = target instanceof Element ? target.closest("[role=dialog]") : undefined;
  // ダイアログの中のキーは、ダイアログだけが受け取る。書きかけのコメントを一緒に閉じない。
  if ((dialog ?? undefined) !== undefined) return false;
  const pressed = target instanceof Element ? target.closest(".comment-surface") : undefined;
  return (pressed ?? undefined) === undefined ? isActive : pressed === surface;
}

function isStartKey(event: KeyboardEvent): boolean {
  const { altKey, code, ctrlKey, metaKey, shiftKey, target } = event;
  const isCommand = ctrlKey || metaKey;
  // 文を書いている途中でも使えるキー。
  if (code === "KeyM") return altKey && isCommand;
  return code === "KeyC" && !(altKey || isCommand || shiftKey) && !isTypingPlace(target);
}

function isTypingPlace(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest("input,textarea,select,[contenteditable=true],[role=dialog]") !== null
  );
}
