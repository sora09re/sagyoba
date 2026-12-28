import { describe, expect, it } from "vite-plus/test";
import { importDiagramFile } from "./diagram-file-import";
import { mergeDiagramFile } from "./diagram-file-merge";
import { toDiagramFileKey, writeDiagramFileText } from "./document-file-text";
import { toFileKind } from "./file-kind";
import { blankFlowchartTemplate } from "@/entities/flowchart/@x/studio-file";
import { toStudioFileSummary } from "./studio-file";
import {
  chatTemplate,
  createMarkdownFromTemplate,
  importMarkdownDocument,
  kanbanTemplate,
  renameMarkdownDocument,
} from "@/entities/markdown/@x/studio-file";

describe("markdown files", () => {
  it("stays a chat after it is named, but not when a note only mentions the mark", () => {
    const created = createMarkdownFromTemplate(chatTemplate, { id: "a", now: "", title: "相談" });
    expect(toFileKind(created)).toBe("chat");
    expect(toFileKind(renameMarkdownDocument(created, "別の名前"))).toBe("chat");
    expect(toStudioFileSummary(created).kind).toBe("chat");
    const mention = "# 使い方\n\n次の印を付けます。\n\n<!-- sagyoba-mode: chat -->\n";
    expect(toFileKind(importMarkdownDocument(mention))).toBe("note");
  });

  it("reads a kanban note as its own kind, and a diagram as a diagram", () => {
    expect(toFileKind(importMarkdownDocument(kanbanTemplate.text))).toBe("kanban");
    expect(toFileKind(blankFlowchartTemplate)).toBe("diagram");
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
});
