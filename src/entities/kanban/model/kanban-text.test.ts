import { describe, expect, it } from "vite-plus/test";
import {
  addKanbanCard,
  addKanbanColumn,
  changeKanbanCard,
  checkKanbanCard,
  moveKanbanCard,
  moveKanbanColumn,
  readKanban,
  removeKanbanCard,
  removeKanbanColumn,
  renameKanbanColumn,
} from "./kanban-text";

const board = `# 開発

<!-- sagyoba-mode: kanban -->

## 未着手

- [ ] 検索
  速くする

  - 計る
- [x] 検索
* 印なし

## 作業中

## 完了

メモ
`;

/** 列ごとのカードの名前。 */
const toTitles = (text: string) =>
  readKanban(text).map(({ cards, title }) => [title].concat(cards.map((card) => card.title)));

describe("kanban text", () => {
  it("reads headings as columns and top-level items as cards", () => {
    expect(readKanban(board)).toStrictEqual([
      {
        cards: [
          { id: "検索#0", isDone: false, note: "速くする\n\n- 計る", title: "検索" },
          { id: "検索#1", isDone: true, note: "", title: "検索" },
          { id: "印なし#0", isDone: undefined, note: "", title: "印なし" },
        ],
        isEmpty: false,
        title: "未着手",
      },
      { cards: [], isEmpty: true, title: "作業中" },
      { cards: [], isEmpty: false, title: "完了" },
    ]);
  });

  it("numbers a card that would get the name of another card", () => {
    const text = "## A\n\n## B\n\n- [ ] a\n- [ ] b\n";
    const added = addKanbanCard(0, "a\nmemo")(text);
    expect(toTitles(added)).toStrictEqual([
      ["A", "a (2)"],
      ["B", "a", "b"],
    ]);
    expect(readKanban(added)[0].cards[0].note).toBe("memo");
    expect(toTitles(addKanbanCard(0, "a")(added))[0]).toStrictEqual(["A", "a (2)", "a (3)"]);
    expect(toTitles(changeKanbanCard("b#0", "a")(text))[1]).toStrictEqual(["B", "a", "a (2)"]);
  });

  it("keeps the name of a card when only its note changes", () => {
    const text = "## A\n\n- [ ] a\n- [ ] a\n";
    expect(toTitles(changeKanbanCard("a#1", "a\nmemo")(text))).toStrictEqual([["A", "a", "a"]]);
  });

  it("does not read code as columns or cards", () => {
    const text = "## A\n\n- a\n  ```sh\n  ## b\n  - c\n  ```\n\n```\n## d\n- e\n```\n";
    expect(toTitles(text)).toStrictEqual([["A", "a"]]);
    expect(readKanban(text)[0].cards[0].note).toBe("```sh\n## b\n- c\n```");
  });

  it("moves a card with its note, and back to the same text", () => {
    const moved = moveKanbanCard("検索#0", 1)(board);
    expect(moved).toBe(
      board
        .replace("- [ ] 検索\n  速くする\n\n  - 計る\n", "")
        .replace("## 作業中\n", "## 作業中\n\n- [ ] 検索\n  速くする\n\n  - 計る\n"),
    );
    // 名前の同じカードは、上から数えて見分ける。
    expect(moveKanbanCard("検索#1", 0, "検索#0")(moved)).toBe(board);
  });

  it("moves a card within its column", () => {
    const text = "## A\n- a\n- b\n- c";
    expect(moveKanbanCard("a#0", 0, "c#0")(text)).toBe("## A\n- b\n- a\n- c");
    expect(moveKanbanCard("a#0", 0)(text)).toBe("## A\n- b\n- c\n- a");
    expect(moveKanbanCard("c#0", 0, "a#0")(text)).toBe("## A\n- c\n- a\n- b");
    expect(moveKanbanCard("b#0", 0, "b#0")(text)).toBe(text);
    expect(moveKanbanCard("b#0", 0, "c#0")(text)).toBe(text);
    expect(moveKanbanCard("c#0", 0)(text)).toBe(text);
  });

  it("adds and removes cards without piling up blank lines", () => {
    const text = "## A\n\n## B\n";
    const added = addKanbanCard(0, " a \n詳しく\n\n続き ")(text);
    expect(added).toBe("## A\n\n- [ ] a\n  詳しく\n\n  続き\n\n## B\n");
    expect(removeKanbanCard("a#0")(added)).toBe(text);
    expect(addKanbanCard(1, "b")(text)).toBe("## A\n\n## B\n\n- [ ] b\n");
    expect(addKanbanCard(0, "a")("## A\n## B")).toBe("## A\n\n- [ ] a\n\n## B");
    expect(addKanbanCard(0, " ")(text)).toBe(text);
  });

  it("changes the text and the check of a card", () => {
    expect(changeKanbanCard("a#0", "b\nc")("## A\n10. a\n    x")).toBe("## A\n10. b\n    c");
    expect(changeKanbanCard("a#0", "")("## A\n- a")).toBe("## A\n- a");
    expect(checkKanbanCard("a [x]#0", true)("## A\n- [ ] a [x]")).toBe("## A\n- [x] a [x]");
    // AI が先に消したカードなら、何も変えない。
    expect(checkKanbanCard("b#0", true)("## A\n- [ ] a")).toBe("## A\n- [ ] a");
  });
});

describe("kanban notes and code", () => {
  it.each(["## b", "# b", "```\ncode", "````\n```\n````", "~~~\n```", "```js\n## b\n- c"])(
    "keeps every card and column when a note has %j",
    (note) => {
      const text = "## A\n\n- [ ] a\n- [ ] b\n\n## B\n\n1. c\n\n## C\n\n- [x] d\n";
      const titles = [
        ["A", "a", "b"],
        ["B", "c"],
        ["C", "d"],
      ];
      const changed = changeKanbanCard("a#0", `a\n${note}`)(text);
      expect(toTitles(changed)).toStrictEqual(titles);
      expect(readKanban(changed)[0].cards[0].note).toBe(note);
      expect(toTitles(changeKanbanCard("c#0", `c\n${note}`)(text))).toStrictEqual(titles);
      // 動かして戻すと、元の文に戻る。
      const moved = moveKanbanCard("a#0", 2)(changed);
      expect(moveKanbanCard("a#0", 0, "b#0")(moved)).toBe(changed);
    },
  );

  it("does not hide columns after unclosed code outside of cards", () => {
    const text = "## A\n\n```\na\n\n## B\n\n- b\n  ```\n  c\n  ```\n\n## C\n\n- d\n";
    expect(toTitles(text)).toStrictEqual([["A"], ["B", "b"], ["C", "d"]]);
  });
});

describe("kanban columns", () => {
  it("moves a column with everything in it, and back to the same text", () => {
    const moved = moveKanbanColumn(0, 2)(board);
    expect(toTitles(moved)).toStrictEqual([
      ["作業中"],
      ["完了"],
      ["未着手", "検索", "検索", "印なし"],
    ]);
    expect(moved).toContain("-->\n\n## 作業中\n\n## 完了\n\nメモ\n\n## 未着手\n\n- [ ] 検索\n");
    expect(moved.endsWith("* 印なし\n")).toBe(true);
    expect(moveKanbanColumn(2, 0)(moved)).toBe(board);
    expect(moveKanbanColumn(1, 1)(board)).toBe(board);
    expect(moveKanbanColumn(3, 0)(board)).toBe(board);
    expect(moveKanbanColumn(1, 0)("## A\n- a\n## B")).toBe("## B\n## A\n- a");
  });

  it("does not hide other columns in unclosed code by moving a column", () => {
    const text = "## A\n\n```\na\n\n## B\n\n```js\nb\n";
    expect(toTitles(text)).toStrictEqual([["A"], ["B"]]);
    expect(moveKanbanColumn(1, 0)(text)).toBe(text);
  });

  it("adds, renames and removes columns, but keeps a column with text", () => {
    const text = addKanbanColumn(" 保留 ")(board);
    expect(toTitles(text).at(-1)).toStrictEqual(["保留"]);
    expect(removeKanbanColumn(3)(text)).toBe(board);
    expect(removeKanbanColumn(2)(text)).toBe(text);
    expect(toTitles(renameKanbanColumn(1, "進行中")(board))[1]).toStrictEqual(["進行中"]);
    expect(addKanbanColumn("A")("")).toBe("## A\n");
  });
});
