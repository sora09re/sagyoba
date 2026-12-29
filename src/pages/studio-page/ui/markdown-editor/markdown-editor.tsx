import { use, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { MarkdownDocument } from "../../../../entities/flowchart";
import { CommentFilesContext } from "../comments/comment-files-context";
import { openLink } from "../../../../shared/ui/controls";
import { NoteBlock } from "./note-block";
import { NoteProblem } from "./note-problem";
import { NoteTools } from "./note-tools";
import { useNoteImages } from "./use-note-images";
import { useNoteView } from "./use-note-view";
import { useKeyboardRoom } from "./use-keyboard-room";
import "./markdown-editor.css";
import "./note.css";

type MarkdownEditorProps = {
  readonly document: MarkdownDocument;
  readonly onChangeText: (shown: string, next: string) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** Markdown のノートの画面。読む形のまま書ける。 */
export function MarkdownEditor({ document, onChangeText, onOpenFile }: MarkdownEditorProps) {
  const { clearProblem, problem, saveImages } = useNoteImages();
  const { linkable } = use(CommentFilesContext);
  const { blocks, hostRef, isWriting, readView } = useNoteView({
    files: linkable,
    onChangeText,
    onOpenLink: (href) => {
      openLink(href, onOpenFile);
    },
    onSaveImages: saveImages,
    text: document.text,
  });
  const editorRef = useRef<HTMLElement>(null);
  const rendered = useSyncExternalStore(blocks.subscribe, blocks.read);
  useKeyboardRoom(editorRef, isWriting || rendered.some(({ cell }) => cell !== undefined));

  return (
    <section ref={editorRef} aria-label={document.title} className="app-panel markdown-editor">
      <NoteTools isWriting={isWriting} readView={readView} />
      <div ref={hostRef} className="note" />
      {problem !== undefined && <NoteProblem text={problem} onClose={clearProblem} />}
      {rendered.map((block) =>
        createPortal(
          <NoteBlock block={block} readView={readView} onOpenFile={onOpenFile} />,
          block.dom,
          block.key,
        ),
      )}
    </section>
  );
}
