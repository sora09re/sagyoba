import type { MindmapDB } from "mermaid/dist/diagrams/mindmap/mindmapDb.js";
import type { MindmapNode } from "mermaid/dist/diagrams/mindmap/mindmapTypes.js";
import { t } from "../../../shared/lib/i18n";
import { readMermaidTitle } from "./mermaid-import-parser";
import { toPlainText } from "./mermaid-text";
import { readMindmapArrangement } from "./mindmap-arrangement";
import { defaultMindmapTopicLabel } from "./mindmap-editing";
import { toMindmapTopicShape } from "./mindmap-mermaid";
import { dropRedundantTextId } from "./mindmap-tree";
import type { MindmapDiagram, MindmapTopic } from "./types";
import { untitledImportTitles } from "./untitled-import";

export function importMindmapDatabase(db: object, code: string): MindmapDiagram {
  if (!isMindmapDb(db)) throw new Error(t("マインドマップのデータを読み取れませんでした。"));
  const rootNode = db.getMindmap() ?? undefined;
  if (rootNode === undefined) throw new Error(t("トピックがある mindmap を入力してください。"));
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    title: readMermaidTitle(code) ?? untitledImportTitles.mindmap,
    type: "mindmap",
    createdAt: now,
    updatedAt: now,
    mindmapModel: { ...readMindmapArrangement(code), root: toTopic(rootNode) },
  };
}

function toTopic(node: MindmapNode): MindmapTopic {
  const textId = toPlainText(node.nodeId).trim();
  const className = toOptionalText(node.class);
  const icon = toOptionalText(node.icon);
  return dropRedundantTextId({
    id: `topic_${node.id + 1}`,
    label: toPlainText(node.descr).trim() || textId || defaultMindmapTopicLabel,
    shape: toMindmapTopicShape(node.type),
    children: node.children.map((child) => toTopic(child)),
    ...(textId === "" ? {} : { textId }),
    ...(icon === undefined ? {} : { icon }),
    ...(className === undefined ? {} : { className }),
  });
}

function toOptionalText(text: string | undefined): string | undefined {
  return toPlainText(text ?? "").trim() || undefined;
}

function isMindmapDb(db: object): db is MindmapDB {
  return "getMindmap" in db && typeof db.getMindmap === "function";
}
