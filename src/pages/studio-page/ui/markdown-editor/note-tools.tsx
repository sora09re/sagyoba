import type { ComponentProps } from "react";
import { HistoryButtons } from "../../../../shared/ui/canvas";
import { PaneTools } from "../../../../shared/ui/layout";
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
