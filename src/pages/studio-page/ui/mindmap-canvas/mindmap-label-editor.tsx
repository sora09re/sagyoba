import { useEffect, useRef } from "react";
import { useCommitDraft } from "../../../../shared/lib/commit-draft";
import { t } from "../../../../shared/lib/i18n";
import { commitOnEnter, isTypingKey } from "../../../../shared/lib/keyboard";
import { LabelTextarea } from "../flowchart-canvas/label-textarea";

export function MindmapLabelEditor({
  label,
  onCommit,
  onEnd,
  topicId,
}: {
  readonly label: string;
  readonly onCommit: (label: string) => void;
  readonly onEnd: () => void;
  readonly topicId: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { commit, onChange, text } = useCommitDraft({ onCommit, syncKey: topicId, value: label });

  useEffect(() => {
    const textarea = textareaRef.current;
    const node = textarea?.closest<HTMLElement>(".react-flow__node");
    textarea?.focus({ preventScroll: true });
    textarea?.select();
    return () => {
      if (isFocusUnclaimed()) node?.focus({ preventScroll: true });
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

function isFocusUnclaimed(): boolean {
  return document.activeElement === document.body;
}
