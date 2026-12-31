import { describe, expect, it } from "vite-plus/test";
import { addScrapPost, changeScrapPost, readScrap, removeScrapPost } from "./scrap-text";

const head = "# ぬか漬け\n\n<!-- sagyoba-mode: scrap -->\n";
const now = new Date(2026, 11, 31, 8, 5);
const two = `${head}\n## 2026-12-30 07:45\n\nしょっぱい。\n\n## 2026-12-31 08:05\n\nよかった。\n`;

describe("scrap text", () => {
  it("adds posts at the end, and tells two in the same minute apart", () => {
    const first = addScrapPost("  一つ目\n", now)(head);
    expect(first).toBe(`${head}\n## 2026-12-31 08:05\n\n一つ目\n`);
    const second = addScrapPost("二つ目", now)(first);
    expect(readScrap(second).posts).toStrictEqual([
      {
        at: "2026-12-31T08:05",
        id: "2026-12-31 08:05#0",
        name: "2026-12-31 08:05",
        text: "一つ目",
      },
      {
        at: "2026-12-31T08:05",
        id: "2026-12-31 08:05 (2)#0",
        name: "2026-12-31 08:05 (2)",
        text: "二つ目",
      },
    ]);
    expect(addScrapPost(" \n", now)(head)).toBe(head);
  });

  it("keeps headings and unclosed code inside a post", () => {
    const text = addScrapPost("## 材料\n\n```\n閉じていない", now)(head);
    const next = addScrapPost("次", now)(text);
    expect(readScrap(next).posts.map((post) => post.text)).toStrictEqual([
      "## 材料\n\n```\n閉じていない",
      "次",
    ]);
  });

  it("does not split a post at a line that looks like the heading of a post", () => {
    const text = addScrapPost("写し\n## 2026-01-01 00:00\n続き", now)(head);
    expect(readScrap(text).posts).toHaveLength(1);
  });

  it("changes one post and keeps its time and the other posts", () => {
    const changed = changeScrapPost("2026-12-30 07:45#0", "とてもしょっぱい。")(two);
    expect(changed).toBe(two.replace("しょっぱい", "とてもしょっぱい"));
    const last = changeScrapPost("2026-12-31 08:05#0", "次はにんじん。")(two);
    expect(last).toBe(two.replace("よかった。", "次はにんじん。"));
    expect(changeScrapPost("ない#0", "a")(two)).toBe(two);
  });

  it("removes one post", () => {
    expect(removeScrapPost("2026-12-30 07:45#0")(two)).toBe(
      `${head}\n## 2026-12-31 08:05\n\nよかった。\n`,
    );
    expect(removeScrapPost("2026-12-31 08:05#0")(two)).toBe(
      `${head}\n## 2026-12-30 07:45\n\nしょっぱい。\n`,
    );
  });

  it("shows what is written before the first post", () => {
    expect(readScrap(two).intro).toBe("");
    expect(readScrap(`${head}\nはじめに\n\n## 目的\n`)).toStrictEqual({
      intro: "はじめに\n\n## 目的",
      posts: [],
    });
  });
});
