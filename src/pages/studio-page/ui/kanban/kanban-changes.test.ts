import { expect, it } from "vite-plus/test";
import { readKanban } from "../../../../entities/kanban";
import { findKanbanChanges } from "./kanban-changes";

const compare = (before: string, after: string) => {
  const { added, changed, removed } = findKanbanChanges(readKanban(before), readKanban(after));
  return { added: [...added], changed: [...changed], removed: [...removed] };
};

it("finds moved, checked and new cards, but not the cards that they push", () => {
  expect(
    compare(
      "## A\n- [ ] a\n- [ ] b\n- [ ] c\n## B\n- [ ] d",
      "## A\n- [ ] new\n- [ ] b\n- [x] c\n## B\n- [ ] a\n- [ ] d\n- [ ] e",
    ),
  ).toEqual({ added: ["new#0", "e#0"], changed: ["new#0", "c#0", "a#0", "e#0"], removed: [] });
  expect(compare("## A\n- a\n- b", "## A\n- b")).toEqual({
    added: [],
    changed: [],
    removed: ["a#0"],
  });
});

it("treats a new first line as a change of the same card", () => {
  expect(compare("## A\n- a\n- b", "## A\n- a\n- c")).toEqual({
    added: [],
    changed: ["c#0"],
    removed: [],
  });
});

it("does not count cards as moved when a column is added before them", () => {
  expect(compare("## A\n- a", "## New\n## A\n- a").changed).toEqual([]);
});
