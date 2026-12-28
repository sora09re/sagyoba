import { expect, it } from "vite-plus/test";
import { toCellParts } from "./cell-links";

const read = (text: string) =>
  toCellParts(text).map(({ href, text: shown }) => (href === undefined ? shown : [shown, href]));

it.each([
  ["", []],
  ["ただの文 [x]", ["ただの文 [x]"]],
  [
    "前 [注文](order.mmd) と [外](https://a.b/c) 後",
    ["前 ", ["注文", "order.mmd"], " と ", ["外", "https://a.b/c"], " 後"],
  ],
  [String.raw`[a\[1\]](a%20b.md)`, [["a[1]", "a%20b.md"]]],
  ["![絵](a.png)", ["![絵](a.png)"]],
])("splits %s into links and text", (text, expected) => {
  expect(read(text)).toStrictEqual(expected);
});
