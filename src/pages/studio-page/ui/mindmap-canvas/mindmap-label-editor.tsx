import { useEffect, useRef } from "react";
import { useCommitDraft } from "../../../../shared/lib/commit-draft";
import { t } from "../../../../shared/lib/i18n";
import { commitOnEnter, isTypingKey } from "../../../../shared/lib/keyboard";
import { LabelTextarea } from "../flowchart-canvas/label-textarea";

/** トピックの文字を、その場で書き換える欄。Enter で決定、Shift+Enter で改行、Escape で取り消す。 */
export function MindmapLabelEditor({
  label,
  onCommit,
  onEnd,
  topicId,
}: {
  readonly label: string;
  readonly onCommit: (label: string) => void;
  /** 書き換えが終わり、欄を消してよいとき。 */
  readonly onEnd: () => void;
  readonly topicId: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { commit, onChange, text } = useCommitDraft({ onCommit, syncKey: topicId, value: label });

  useEffect(() => {
    const textarea = textareaRef.current;
    const node = textarea?.closest<HTMLElement>(".react-flow__node");
    // 画面の外のトピックでも、キャンバスがずれないようにする。
    textarea?.focus({ preventScroll: true });
    textarea?.select();
    return () => {
      // ほかの場所を押して閉じたときは、フォーカスを奪わない。
      if (document.activeElement === document.body) node?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <LabelTextarea
      ref={textareaRef}
      aria-label={t("トピックの文字")}
      className="mindmap-topic-input nodrag nopan"
      lineCount={text.split("\n").length}
      value={text}
      onBlur={() => {
        commit();
        onEnd();
      }}
      onChange={onChange}
      onKeyDown={(event) => {
        commitOnEnter(event);
        if (event.key === "Escape" && !isTypingKey(event.nativeEvent)) onEnd();
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    />
  );
}
