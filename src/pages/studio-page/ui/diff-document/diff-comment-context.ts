import { createContext } from "react";
import type { DiffLinesTarget } from "#shared/diff-lines.ts";
import type { DiffMark } from "../../model/comments/diff-line-places";

export const CommentOnLinesContext = createContext<((on: DiffLinesTarget) => void) | undefined>(
  undefined,
);

export const DiffMarksContext = createContext<readonly DiffMark[]>([]);
