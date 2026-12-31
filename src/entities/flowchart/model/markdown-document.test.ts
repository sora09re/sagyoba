import { describe, expect, it } from "vite-plus/test";
import {
  importDiagramFile,
  mergeDiagramFile,
  toDiagramFileKey,
  writeDiagramFileText,
} from "./diagram-file";
import { toFileKind } from "./file-kind";
import { blankFlowchartTemplate } from "./flowchart-template";
import { toStudioFileSummary } from "./flowchart-diagram";
import {
  chatTemplate,
  createMarkdownFromTemplate,
  editMarkdownText,
  importMarkdownDocument,
  kanbanTemplate,
  renameMarkdownDocument,
  scrapTemplate,
} from "./markdown-document";

describe("markdown documents", () => {
  it("stays a chat after it is named, but not when a note only mentions the mark", () => {
    const created = createMarkdownFromTemplate(chatTemplate, { id: "a", now: "", title: "相談" });
    expect(toFileKind(created)).toBe("chat");
    expect(toFileKind(renameMarkdownDocument(created, "別の名前"))).toBe("chat");
    expect(toStudioFileSummary(created).kind).toBe("chat");
    const mention = "# 使い方\n\n次の印を付けます。\n\n<!-- sagyoba-mode: chat -->\n";
    expect(toFileKind(importMarkdownDocument(mention))).toBe("note");
  });

  it("reads a kanban note and a scrap as their own kinds, and a diagram as a diagram", () => {
    expect(toFileKind(importMarkdownDocument(kanbanTemplate.text))).toBe("kanban");
    expect(toFileKind(importMarkdownDocument(scrapTemplate.text))).toBe("scrap");
    expect(toFileKind(blankFlowchartTemplate)).toBe("diagram");
  });

  it("takes the title from the first heading outside code", () => {
    expect(importMarkdownDocument("```sh\n# いいえ\n```\n\n## はい ##\n").title).toBe("はい");
  });

  it("writes exactly the text it read", async () => {
    const text = "---\na: 1\n---\r\n本文  \n";
    const imported = await importDiagramFile(text, "a.md");
    expect(imported.type).toBe("markdown");
    expect(writeDiagramFileText(imported)).toBe(text);
    const changed = await importDiagramFile("別の文", "a.md");
    expect(toDiagramFileKey(changed)).not.toBe(toDiagramFileKey(imported));
    const merged = mergeDiagramFile({ code: "", current: imported, imported: changed });
    expect(merged.changes.changed).toBe(1);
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
    {
      change: "above and below what was typed",
      current: "A\nb\nc\nd\nE\n",
      next: "a\nb\nc!\nd\ne\n",
      result: "A\nb\nc!\nd\nE\n",
    },
    {
      change: "elsewhere when both changed the same word",
      current: "A\nb\nC\nd\nE\n",
      next: "a\nb\n!\nd\ne\n",
      result: "A\nb\n!\nd\nE\n",
    },
  ])("keeps the changes of the file $change", ({ current, next, result }) => {
    const document = importMarkdownDocument(current);
    expect(editMarkdownText(document, "a\nb\nc\nd\ne\n", next).text).toBe(result);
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
