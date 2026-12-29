import { describe, expect, it } from "vite-plus/test";
import { toMermaidMarkdownCodeBlock } from "./mermaid-markdown";

describe("toMermaidMarkdownCodeBlock", () => {
  it("wraps Mermaid code in a mermaid fenced code block", () => {
    expect(toMermaidMarkdownCodeBlock("flowchart TB\n  A --> B")).toBe(
      "```mermaid\nflowchart TB\n  A --> B\n```",
    );
  });

  it.each([
    ["erDiagram\n  USER ||--o{ ORDER : places"],
    ["sequenceDiagram\n  Alice->>Bob: Hello"],
    ["stateDiagram-v2\n  [*] --> Idle"],
    ["classDiagram\n  class User"],
  ])("wraps other diagram types the same way: %s", (code) => {
    const block = toMermaidMarkdownCodeBlock(code);

    expect(block.startsWith("```mermaid\n")).toBe(true);
    expect(block.endsWith("\n```")).toBe(true);
    expect(block).toContain(code);
  });

  it("drops trailing blank lines before the closing fence", () => {
    expect(toMermaidMarkdownCodeBlock("flowchart TB\n\n")).toBe("```mermaid\nflowchart TB\n```");
  });

  it("uses a longer fence when the code itself contains backticks", () => {
    expect(toMermaidMarkdownCodeBlock('flowchart TB\n  A["```"]')).toBe(
      '````mermaid\nflowchart TB\n  A["```"]\n````',
    );
  });

  it("keeps empty code empty", () => {
    expect(toMermaidMarkdownCodeBlock("  \n")).toBe("");
  });
});
