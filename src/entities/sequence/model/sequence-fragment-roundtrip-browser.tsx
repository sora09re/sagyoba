import { array as arrayOf, assert, asyncProperty } from "fast-check";
import { expect, it } from "vite-plus/test";
import { addSequenceFragmentBranch } from "./sequence-fragment-branches";
import {
  sequenceFragmentEditArbitrary,
  toOrphanParentIds,
} from "./sequence-fragment-edit-arbitrary";
import { wrapSequenceItemsInFragment } from "./sequence-fragment-editing";
import { toSequenceTree } from "./sequence-fragment-tree";
import { parseSequenceEntries, toExpectedSequenceEntries } from "./sequence-mermaid-entries";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { sequenceDiagramTemplate } from "./sequence-template";

/**
 * 枠（Loop・Alt など）を、キャンバスと同じ操作でランダムに作ったり出し入れしたりしたあと、
 * Mermaid に書き出して mermaid のパーサーで読み直すと、入れ子・else・and を含めて同じ並びに戻ることを確かめる。
 */

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 30);

it("reads back nested frames, else and and branches after random canvas edits", async () => {
  await assert(
    asyncProperty(arrayOf(sequenceFragmentEditArbitrary, { maxLength: 16 }), async (edits) => {
      const diagram = edits.reduce((current, edit) => edit(current), sequenceDiagramTemplate);
      expect(await parseSequenceEntries(generateSequenceMermaid(diagram))).toEqual(
        toExpectedSequenceEntries(toSequenceTree(diagram)),
      );
      // 枠を消したり外したりしても、なくなった枠を親に持つものが残らない。
      expect(toOrphanParentIds(diagram)).toEqual([]);
    }),
    { endOnFailure: true, numRuns },
  );
}, 300_000);

it("compares real nested frames, not empty lists", async () => {
  const loop = wrapSequenceItemsInFragment(sequenceDiagramTemplate, {
    itemIds: ["message_1", "message_2"],
    kind: "loop",
  });
  const alt = addSequenceFragmentBranch(
    wrapSequenceItemsInFragment(loop, { itemIds: ["message_2"], kind: "alt" }),
    { fragmentId: "extension_2" },
  );
  const parsed = await parseSequenceEntries(generateSequenceMermaid(alt));

  expect(parsed).toEqual([
    ["block", 10, "繰り返し条件"],
    ["participant_1", "participant_2", "リクエスト"],
    ["block", 12, "条件"],
    ["participant_2", "participant_1", "レスポンス"],
    ["block", 13, "その他"],
    ["block", 14, ""],
    ["block", 11, ""],
  ]);
  expect(toExpectedSequenceEntries(toSequenceTree(alt))).toEqual(parsed);
});
