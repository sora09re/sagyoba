export {
  applyClassPositions,
  layoutClassDiagram,
  writeClassLayoutComments,
} from "./class-diagram-layout";
export { toClassNoteLinkId, toClassNotePosition, toClassNoteSize } from "./class-diagram-notes";
export { toClassNodeSize, toClassPosition } from "./class-diagram-geometry";
export {
  addClassDiagramNamespace,
  moveClassesToNamespace,
  removeClassDiagramNamespace,
  renameClassDiagramNamespace,
  toClassNamespaceBounds,
} from "./class-diagram-namespaces";
export type { ClassDiagramNamespace, ClassDiagramNote } from "../studio-file/text-diagram-types";
