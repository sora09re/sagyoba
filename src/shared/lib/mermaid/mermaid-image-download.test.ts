import { describe, expect, it } from "vite-plus/test";
import { toMermaidDownloadFilename } from "./mermaid-image-download";

describe("Mermaid image download", () => {
  it("creates a filesystem-safe filename from the diagram title", () => {
    expect(toMermaidDownloadFilename('  注文フロー: "確認"  ')).toBe("注文フロー- -確認-.png");
    expect(toMermaidDownloadFilename("   ")).toBe("mermaid-diagram.png");
  });
});
