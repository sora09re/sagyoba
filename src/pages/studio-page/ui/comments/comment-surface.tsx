import { useRef, type MouseEvent, type ReactNode } from "react";
import {
  isChatDocument,
  isKanbanDocument,
  isWrittenDocument,
  type StudioFile,
} from "../../../../entities/flowchart";
import type { CommentView } from "../../model/comments/comment-view";
import type { Comments } from "../../model/comments/comments";
import { toDiagramElements } from "../../model/diagram-elements";
import { CommentStarters } from "./comment-starters";
import type { ElementEditor } from "./element-editor-card";
import { findPressedText, readQuote } from "../quotes/quotes";
import { SurfaceLayer } from "./surface-layer";
import { useQuoteMarks } from "./use-quote-marks";
import { useCommentView } from "./use-comment-view";
import "./comments.css";

type CommentSurfaceProps = {
  readonly children: ReactNode;
  readonly comments: Comments | undefined;
  readonly diagram: StudioFile;
  /** 選んでいる要素の編集。選んでいなければ undefined。 */
  readonly editor?: ElementEditor | undefined;
  readonly onChangeView: (view: CommentView) => void;
  /** 開いているコメントか編集。 */
  readonly view: CommentView;
};

/**
 * 図の上に、コメントを重ねる。どの種類の図でも同じ作りで、図の描き方には触らない。
 * コメントは図のファイルとは別のファイルに残り、Mermaid には書かない。
 */
export function CommentSurface({
  children,
  comments,
  diagram,
  editor,
  onChangeView,
  view,
}: CommentSurfaceProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const elements = toDiagramElements(diagram);
  const isKanban = isKanbanDocument(diagram);
  // カンバンと表では、文ではなくカードか行にコメントを付ける。
  const hasCards = isKanban || diagram.type === "table";
  const hasPinsInCards = hasCards || diagram.type === "diff";
  const hasQuotes = isWrittenDocument(diagram) && !hasCards;
  const controls = useCommentView({
    elements,
    isEnabled: comments !== undefined,
    // 会話に付けるのは、選んだ文だけ。全体に付けると、会話そのものと見分けられない。
    isQuoteNeeded: isChatDocument(diagram),
    onChangeView,
    readQuote: hasQuotes ? () => readQuote(surfaceRef.current) : undefined,
    surfaceRef,
    view,
  });
  useQuoteMarks({
    draft: view.kind === "draft" ? view.on : undefined,
    onOpen: (id) => {
      controls.openThread(id, true);
    },
    surfaceRef,
    threads: comments?.threads ?? [],
  });

  const isPicking = view.kind === "picking";
  /** 付ける所を選ぶあいだは、図の選択や移動を起こさない。 */
  const holdPointer = (event: MouseEvent) => {
    if (isPicking && !isCommentUi(event.target)) event.stopPropagation();
  };

  return (
    <div
      ref={surfaceRef}
      className="comment-surface"
      data-kind={diagram.type}
      data-picking={isPicking}
      role="presentation"
      onMouseDownCapture={holdPointer}
      onPointerDownCapture={holdPointer}
      onClickCapture={(event) => {
        holdPointer(event);
        if (!(event.target instanceof Element) || isCommentUi(event.target)) return;
        // 選択肢の一覧などは、図の外（data-portal）に描かれる。
        if (!event.currentTarget.contains(event.target)) return;
        if (isPicking) controls.pick({ x: event.clientX, y: event.clientY });
        // 線の名前などは、押したことを外に伝えないので、先に受け取る。
        // カンバンのカードと表の行は、中にコメントのボタンがある。
        else if (!hasCards) controls.press(event.target);
      }}
      onClick={({ clientX, clientY, currentTarget, target }) => {
        if (!(target instanceof Element) || isCommentUi(target)) return;
        const id = findPressedText(currentTarget, target, { x: clientX, y: clientY });
        if (id !== undefined) controls.openThread(id, true);
      }}
      onPointerMove={(event) => {
        if (isPicking) controls.hover({ x: event.clientX, y: event.clientY });
      }}
    >
      <CommentStarters
        comments={comments}
        controls={controls}
        elements={elements}
        hasEditor={editor !== undefined}
        hasPinsInCards={hasPinsInCards}
      >
        {children}
      </CommentStarters>
      <SurfaceLayer
        comments={comments}
        controls={controls}
        editor={editor}
        elements={elements}
        hasPinsInCards={hasPinsInCards}
        surfaceRef={surfaceRef}
      />
    </div>
  );
}

function isCommentUi(target: EventTarget): boolean {
  return (
    target instanceof Element &&
    target.closest(".comment-layer, .comment-pin, .canvas-pane-header") !== null
  );
}
