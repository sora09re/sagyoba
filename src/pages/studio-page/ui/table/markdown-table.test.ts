import { describe, expect, it } from "vite-plus/test";
import { readTable } from "../../../../entities/flowchart";
import { toMarkdownTable } from "./markdown-table";

describe("toMarkdownTable", () => {
  it("writes the column names, a divider, and the rows", () => {
    expect(toMarkdownTable(readTable("名前\t状態\n検索\t未着手\n公開\n"))).toBe(
      "| 名前 | 状態 |\n| --- | --- |\n| 検索 | 未着手 |\n| 公開 |  |",
    );
  });

  it("keeps a cell in one cell when it has line breaks or pipes", () => {
    const text = String.raw`a|b
1\n2
x\\|y
C:\work [a](b.md)
`;
    expect(toMarkdownTable(readTable(text)).split("\n")).toStrictEqual([
      String.raw`| a\|b |`,
      "| --- |",
      "| 1<br>2 |",
      String.raw`| x\\\|y |`,
      String.raw`| C:\work [a](b.md) |`,
    ]);
  });
});
