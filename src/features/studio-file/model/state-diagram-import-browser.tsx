import { describe, expect, it } from "vite-plus/test";
import { importDiagramMermaid } from "./diagram-import";
import { generateDiagramMermaid } from "./diagram-mermaid";
import { isStudioFile } from "./studio-file-validation";
import { removeStateDiagramState } from "../../../entities/state-diagram/model/state-diagram-editing";
import type { StateDiagramTransition } from "../../../entities/state-diagram";

async function importState(source: string) {
  const diagram = await importDiagramMermaid(source);
  if (diagram.type !== "state") throw new Error("Expected state diagram");
  return diagram;
}

const toEnds = ({ fromStateId, toStateId }: StateDiagramTransition) =>
  `${fromStateId} ${toStateId}`;

describe("Mermaid state import", () => {
  it("imports editable states and structured transition labels", async () => {
    const diagram = await importState(`stateDiagram-v2
      [*] --> Idle
      state "待機" as Idle
      Idle --> Active: submit [ready] / save()
      Active --> Active: retry
      Active --> [*]`);
    expect(isStudioFile(diagram)).toBe(true);
    expect(diagram.title).toBe("インポートした状態遷移図");
    expect(diagram.stateModel.states).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "start" }),
        expect.objectContaining({ id: "Idle", label: "待機" }),
        expect.objectContaining({ kind: "end" }),
      ]),
    );
    expect(diagram.stateModel.transitions[1]).toMatchObject({
      fromStateId: "Idle",
      toStateId: "Active",
      label: "submit",
      guard: "ready",
      action: "save()",
    });
    const roundTrip = await importState(generateDiagramMermaid(diagram));
    expect(roundTrip.stateModel.transitions).toEqual(diagram.stateModel.transitions);
  });

  it("accepts legacy syntax, code fences, titles and isolated states", async () => {
    const diagram = await importState(
      '```mermaid\n---\ntitle: 注文状態\n---\nstateDiagram\nstate "未処理" as Pending\n```',
    );
    expect(diagram.title).toBe("注文状態");
    expect(diagram.stateModel.states).toMatchObject([
      { id: "Pending", label: "未処理", kind: "state" },
    ]);
  });

  it("imports choice, fork and join states", async () => {
    const diagram = await importState(`stateDiagram-v2
      state decision <<choice>>
      state split <<fork>>
      state merge <<join>>
      decision --> split: [yes]
      split --> merge: / finish()`);
    expect(diagram.stateModel.states.map((state) => state.kind)).toEqual([
      "choice",
      "fork",
      "join",
    ]);
    expect(diagram.stateModel.transitions).toMatchObject([
      { guard: "yes" },
      { action: "finish()" },
    ]);
  });
});

describe("state import hierarchy and validation", () => {
  it("preserves nested states and scoped start/end transitions on export", async () => {
    const diagram = await importState(`stateDiagram-v2
      [*] --> Work
      state "作業" as Work {
        [*] --> Editing
        Editing --> [*]: done
      }
      Work --> [*]`);
    expect(diagram.stateModel.states).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "Work", kind: "composite", label: "作業" }),
        expect.objectContaining({ id: "Editing", parentStateId: "Work" }),
      ]),
    );
    const restored = await importState(generateDiagramMermaid(diagram));
    expect(restored.stateModel.states).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "Editing", parentStateId: "Work" })]),
    );
    expect(restored.stateModel.transitions.map(toEnds).toSorted()).toEqual(
      diagram.stateModel.transitions.map(toEnds).toSorted(),
    );
    const removed = removeStateDiagramState(diagram, { stateId: "Work" });
    expect(removed.stateModel.states.some((state) => state.parentStateId === "Work")).toBe(false);
    expect(removed.stateModel.transitions).toEqual([]);
  });

  it("rejects empty, malformed, notes and concurrent regions", async () => {
    await expect(importState("stateDiagram-v2")).rejects.toThrow("状態がある");
    await expect(importState("stateDiagram-v2\nstate Outer {")).rejects.toThrow("Parse error");
    await expect(importState("stateDiagram-v2\nA\nnote right of A: note")).rejects.toThrow(
      "ノート",
    );
    await expect(importState("stateDiagram-v2\nstate Outer {\nA\n--\nB\n}")).rejects.toThrow(
      "並行領域",
    );
  });
});

it("keeps Unicode identifiers distinct on re-export", async () => {
  const diagram = await importState(`stateDiagram-v2
    待機 --> 処理: run [items[0] > 1] / save()
    state 判定 <<choice>>
    処理 --> 判定`);
  const restored = await importState(generateDiagramMermaid(diagram));
  expect(restored.stateModel.states.map((state) => state.label).toSorted()).toEqual(
    diagram.stateModel.states.map((state) => state.label).toSorted(),
  );
  expect(restored.stateModel.transitions).toEqual(diagram.stateModel.transitions);
  expect(restored.stateModel.states.find((state) => state.id === "判定")?.kind).toBe("choice");
});
