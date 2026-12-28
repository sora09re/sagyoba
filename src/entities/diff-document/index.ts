export {
  findDiffPlace,
  type DiffMark,
  findDiffLineId,
  toDiffLinesLabel,
} from "./model/diff-line-places";
export { CommentOnLinesContext, DiffMarksContext } from "./ui/diff-comment-context";
export { DiffSample } from "./ui/diff-sample";
export type { DiffDocument } from "./model/types";
export { DiffDocumentView } from "./ui/diff-document-view";
export { readDiffSelection } from "./ui/diff-selection";
