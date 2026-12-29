import { array as arrayOf, assert, asyncProperty, pre } from "fast-check";
import { expect, it } from "vite-plus/test";
import { importDiagramMermaid } from "../studio-file/diagram-import";
import { generateDiagramMermaid } from "../studio-file/diagram-mermaid";
import { stateEditArbitrary } from "./state-diagram-edit-arbitrary";
import { toStateDiagramStructure } from "../studio-file/text-diagram-editing";
import { stateDiagramTemplate } from "../studio-file/text-diagram-template";
import type { StateDiagram } from "../studio-file/types";

/**
 * 状態遷移図をランダムに編集したあと、Mermaid に書き出して mermaid で読み込み直すと、
 * 同じ構造（状態・所属・向き・遷移）に戻ることを確かめる。書き出したコードが mermaid で描けることも確かめる。
 */

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 40);

async function renderable(code: string): Promise<void> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({ securityLevel: "strict", startOnLoad: false });
  const { svg } = await mermaid.render(`state-roundtrip-${crypto.randomUUID()}`, code);
  expect(svg).not.toContain("Syntax error");
}

async function reimport(diagram: StateDiagram): Promise<StateDiagram> {
  const code = generateDiagramMermaid(diagram);
  const restored = await importDiagramMermaid(code);
  if (restored.type !== "state") throw new Error(`Expected a state diagram:\n${code}`);
  await renderable(code);
  return restored;
}

function hasContent(structure: ReturnType<typeof toStateDiagramStructure>): boolean {
  return structure.states.length > 0 || structure.transitions.length > 0;
}

it("restores the same structure after exporting to Mermaid and importing again", async () => {
  await assert(
    asyncProperty(arrayOf(stateEditArbitrary, { maxLength: 25 }), async (edits) => {
      const diagram = edits.reduce((current, edit) => edit.apply(current), stateDiagramTemplate);
      const structure = toStateDiagramStructure(diagram);
      // 開始・終了だけで遷移もない図は、Mermaid では空の図になり読み込めないため除く。
      pre(hasContent(structure));
      const restored = await reimport(diagram);
      expect(toStateDiagramStructure(restored)).toEqual(structure);
    }),
    { endOnFailure: true, numRuns },
  );
}, 300_000);
