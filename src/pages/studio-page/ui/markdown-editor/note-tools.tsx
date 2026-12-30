import type { ComponentProps } from "react";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import { NoteToolbar } from "./note-toolbar";

/** 上の帯に出す、ノートのボタン。 */
export function NoteTools({
  isWriting,
  readView,
}: ComponentProps<typeof NoteToolbar> & { readonly isWriting: boolean }) {
  return (
    <PaneTools>
      <HistoryButtons size="md" />
      {isWriting && <NoteToolbar readView={readView} />}
    </PaneTools>
  );
}
