import { assert, asyncProperty } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { importDiagramFile, mergeDiagramFile, writeDiagramFileText } from "./diagram-file";
import { importDiagramMermaid } from "./diagram-import";
import { generateDiagramMermaid } from "./diagram-mermaid";
import { mindmapRootArbitrary } from "./mindmap-topic-arbitrary";
import { mapMindmapTopics, toMindmapEntries } from "./mindmap-tree";
import { mindmapTemplate } from "./text-diagram-template";
import type { MindmapDiagram, MindmapTopic, StudioFile } from "./types";

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 200);

function toRoot(diagram: StudioFile): MindmapTopic {
  if (diagram.type !== "mindmap" || diagram.mindmapModel.root === undefined) {
    throw new Error("The mind map has no root.");
  }
  return diagram.mindmapModel.root;
}

const withoutIds = (root: MindmapTopic) =>
  mapMindmapTopics(root, (topic) => ({ ...topic, id: "" }));

async function readRoot(source: string): Promise<MindmapTopic> {
  return toRoot(await importDiagramMermaid(source));
}

async function readInto(text: string, current?: StudioFile) {
  const imported = await importDiagramFile(text, "a.mmd");
  return mergeDiagramFile({ code: text, current, imported });
}

function toIds(diagram: StudioFile): Readonly<Record<string, string>> {
  return Object.fromEntries(
    toMindmapEntries(toRoot(diagram)).map(({ topic }) => [topic.label, topic.id]),
  );
}

describe("mindmap in Mermaid", () => {
  it("reads back any tree it wrote", async () => {
    await assert(
      asyncProperty(mindmapRootArbitrary, async (root) => {
        const diagram: MindmapDiagram = { ...mindmapTemplate, mindmapModel: { root } };
        const read = await readRoot(generateDiagramMermaid(diagram));
        expect(withoutIds(read)).toEqual(withoutIds(root));
      }),
      { numRuns },
    );
  }, 300_000);

  it("reads shapes, line breaks, icons and classes that people write by hand", async () => {
    const root = await readRoot(`---
title: 旅行
---
mindmap
  root((旅行))
    行き先<br/>の候補
      ::icon(fa fa-map)
    [四角]
    b(角丸)
    c)雲(
    d))強調((
    e{{六角}}
      :::urgent large
`);
    expect(root).toMatchObject({ label: "旅行", shape: "circle", textId: "root" });
    expect(root.children.map(({ label, shape }) => [label, shape])).toEqual([
      ["行き先\nの候補", "default"],
      ["四角", "square"],
      ["角丸", "rounded"],
      ["雲", "cloud"],
      ["強調", "bang"],
      ["六角", "hexagon"],
    ]);
    expect(root.children[0].icon).toBe("fa fa-map");
    expect(root.children[5].className).toBe("urgent large");
  });

  it("uses the frontmatter title as the name of the diagram", async () => {
    const diagram = await importDiagramMermaid("---\ntitle: 旅行の計画\n---\nmindmap\n  旅行");
    expect(diagram.title).toBe("旅行の計画");
  });
});

describe("mindmap files", () => {
  const text = "mindmap\n  旅行\n    海\n      水着\n    山\n";

  it("keeps the topics, and reports a topic whose parent changed", async () => {
    const { diagram } = await readInto(text);
    const next = await readInto("mindmap\n  旅行\n    海\n    山\n      水着\n", diagram);
    expect(next.changes).toMatchObject({ added: 0, changed: 1, removed: 0 });
    expect(next.changes.nodeIds).toEqual([toIds(diagram)["水着"]]);
    expect(toIds(next.diagram)).toEqual(toIds(diagram));
  });

  it("reports a new order of siblings as a change", async () => {
    const { diagram } = await readInto(text);
    const next = await readInto("mindmap\n  旅行\n    山\n    海\n      水着\n", diagram);
    expect(next.changes).toMatchObject({ added: 0, changed: 1, removed: 0 });
    expect(toIds(next.diagram)).toEqual(toIds(diagram));
  });

  it("does not repeat topics that look like statements of other diagrams", async () => {
    const source =
      "mindmap\n  %% メモ\n  旅行\n    direction LR\n    accTitle: x\n    a:::b\n    style x fill:#f00\n";
    const { diagram } = await readInto(source);
    const renamed = { ...diagram, title: "新しい名前" };
    const written = writeDiagramFileText(renamed, { diagram, text: source });
    expect(written).toBe(
      '---\ntitle: "新しい名前"\n---\nmindmap\n  旅行\n    direction LR\n    accTitle: x\n    a:::b\n    style x fill#58;#35;f00\n  %% メモ\n',
    );
    expect(toIds((await readInto(written, renamed)).diagram)).toEqual(toIds(diagram));
  });
});
