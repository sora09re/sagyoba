import { describe, expect, it } from "vite-plus/test";
import {
  editMarkdownText,
  importMarkdownDocument,
  renameMarkdownDocument,
} from "./markdown-document";

describe("markdown documents", () => {
  it("takes the title from the first heading outside code", () => {
    expect(importMarkdownDocument("```sh\n# いいえ\n```\n\n## はい ##\n").title).toBe("はい");
  });

  it.each([
    { current: "AI\na\nb\n", next: "a\nb!\n", result: "AI\na\nb!\n" },
    { current: "a\nb\nAI\n", next: "a!\nb\n", result: "a!\nb\nAI\n" },
    { current: "a\nb\n", next: "a\n", result: "a\n" },
  ])("keeps both edits made at the same time ($result)", ({ current, next, result }) => {
    const document = importMarkdownDocument(current);
    expect(editMarkdownText(document, "a\nb\n", next).text).toBe(result);
  });

  it.each([
    { renamed: "```\n# a\n```\r\n## 新 $& ##\r\n本文", text: "```\n# a\n```\r\n## 旧 ##\r\n本文" },
    { renamed: "# 新 $&\n\n本文", text: "本文" },
  ])("renames the first heading, or adds one ($text)", ({ renamed, text }) => {
    const document = renameMarkdownDocument(importMarkdownDocument(text), "新 $&");
    expect(document.text).toBe(renamed);
    expect(document.title).toBe("新 $&");
  });

  it("keeps the line endings of the file", () => {
    const document = importMarkdownDocument("a\r\nb");
    expect(editMarkdownText(document, "a\nb", "a\nb\nc").text).toBe("a\r\nb\r\nc");
  });
});
