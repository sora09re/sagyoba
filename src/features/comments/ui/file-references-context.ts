import { createContext } from "react";
import type { FileReference } from "../model/file-references";

export type FileReferences = {
  readonly onOpen: (reference: FileReference) => void;
  readonly references: readonly FileReference[];
};

/** 開いているファイルを参照している所と、その開き方。 */
export const FileReferencesContext = createContext<FileReferences>({
  onOpen: () => {},
  references: [],
});
