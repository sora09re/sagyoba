import { expect, it } from "vite-plus/test";
import { findNoteQuote } from "./find-note-quote";
import { toSurroundings } from "@/shared/ui/comment-ports";

it("finds a ToDo again after it is checked or unchecked", () => {
  const note = "# やること\n- [x] 並び順を決める\n  - 新しい順\n- [ ] 文を考える";
  expect(findNoteQuote(note, { quote: "- [ ] 並び順を決める" })).toBe(7);
  expect(findNoteQuote(note, { quote: "- [x] 文を考える" })).toBe(note.indexOf("- [ ] 文を考える"));
});

it("prefers the same words, and finds nothing for an empty or a missing quote", () => {
  expect(findNoteQuote("- [x] 確認\n- [ ] 確認", { quote: "- [ ] 確認" })).toBe(9);
  expect(findNoteQuote("本文", { quote: "" })).toBe(-1);
  expect(findNoteQuote("本文", { quote: "ない文" })).toBe(-1);
});

/** 選んだときと同じように、前後の文を付けて指す。 */
const quoteAt = (text: string, quote: string, place: number) => {
  const rest = text.slice(place + quote.length);
  const isFound = (found: object) => findNoteQuote(text, { ...found, quote }) === place;
  return { ...toSurroundings(text.slice(0, place), rest, isFound), quote };
};

it("tells the same words apart, also after the note is edited around them", () => {
  const note = "# 朝\n- [ ] 確認\n- [ ] 歯みがき\n# 夜\n- [ ] 確認\n- [ ] 日記\n";
  const second = note.lastIndexOf("確認");
  const quoted = quoteAt(note, "確認", second);
  expect(findNoteQuote(note, quoted)).toBe(second);
  const added = `確認すること\n${note}`;
  expect(findNoteQuote(added, quoted)).toBe(added.lastIndexOf("確認"));
  const checked = note.replaceAll("[ ]", "[x]").replace("日記", "明日の準備");
  expect(findNoteQuote(checked, quoted)).toBe(checked.lastIndexOf("確認"));
  // 前後の文がない、前からあるコメント。
  expect(findNoteQuote(note, { quote: "確認" })).toBe(note.indexOf("確認"));
});

it("keeps longer surroundings only when the short ones look the same", () => {
  const block = `${"あ".repeat(60)}確認${"い".repeat(60)}`;
  const note = `一\n${block}\n二\n${block}\n三`;
  const places = [note.indexOf("確認"), note.lastIndexOf("確認")];
  const quotes = places.map((place) => quoteAt(note, "確認", place));
  expect(quotes.map((quoted) => findNoteQuote(note, quoted))).toEqual(places);
  expect(quotes.map(({ before }) => before?.length)).toEqual([40, 160]);
});

it("does not cut a letter in half", () => {
  const emoji = "\u{1F600}";
  expect(toSurroundings(`${emoji}${"あ".repeat(39)}`, "", () => true).before).toBe("あ".repeat(39));
});
