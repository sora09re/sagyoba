export {
  chatTemplate,
  kanbanTemplate,
  markdownTemplate,
  editKanbanDocument,
  editMarkdownText,
} from "./model/markdown-document";
export type { MarkdownDocument } from "./model/types";
export { MarkdownEditor } from "./ui/markdown-editor";
export {
  isNoteFocused,
  markNoteQuotes,
  readNoteSelection,
  selectNoteQuote,
} from "./ui/note-quotes";
