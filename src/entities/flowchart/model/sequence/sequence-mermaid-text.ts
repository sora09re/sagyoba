import { escapeMermaidText } from "../../../../shared/lib/diagram-core";
/** Mermaid に書く参加者の ID。 */
export function toSequenceTextId(id: string): string {
  return id.replaceAll(/[^\p{L}\p{N}_]/gu, "_");
}

export function escapeSequenceText(text: string): string {
  return escapeMermaidText(text).replaceAll("\n", "<br/>");
}
