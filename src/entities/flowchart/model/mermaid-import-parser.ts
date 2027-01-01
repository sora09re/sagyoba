import { t } from "../../../shared/lib/i18n";
import { JSON_SCHEMA, load } from "js-yaml";
import type { FlowchartDirection } from "./types";

/** Markdown のコードブロックなら、その中身を取り出す。 */
export function toMermaidCode(source: string): string {
  return source.trim().replace(/^```(?:mermaid)?\s*\n([\s\S]*?)\n```$/u, "$1");
}

export async function parseMermaidImport(source: string) {
  const code = toMermaidCode(source);
  if (code === "") throw new Error(t("Mermaid コードを入力してください。"));
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
  // The public parse API does not expose the database needed for editing.
  return {
    // oxlint-disable-next-line typescript/no-deprecated
    parsed: await mermaid.mermaidAPI.getDiagramFromText(code, { title: readMermaidTitle(code) }),
    code,
  };
}

export function readMermaidTitle(code: string): string | undefined {
  const frontmatter = /^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(code);
  if (frontmatter === null) return undefined;
  const metadata: unknown = load(frontmatter[1], { schema: JSON_SCHEMA });
  if (typeof metadata !== "object" || metadata === null || !("title" in metadata)) return undefined;
  return typeof metadata.title === "string" ? metadata.title : undefined;
}

export function toDirection(direction: string | undefined): FlowchartDirection {
  return direction === "LR" || direction === "RL" || direction === "BT" ? direction : "TB";
}
