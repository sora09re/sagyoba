import { array as arrayOf, assert, asyncProperty } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import {
  importDiagramFile,
  mergeDiagramFile,
  moveDiagramFileText,
  toDiagramFileElements,
  toDiagramFileKey,
  writeDiagramFileText,
  type StudioFile,
} from "..";
import {
  handWrittenFiles,
  keptLines,
  trickyDiagrams,
  unnamedDiagrams,
} from "./diagram-file-fixtures";
import { sequenceFragmentEditArbitrary } from "../../../entities/sequence-diagram/model/sequence-fragment-edit-arbitrary";
import { sequenceDiagramTemplate } from "../../../entities/sequence-diagram";
import { stateEditArbitrary } from "../../../entities/state-diagram/model/state-diagram-edit-arbitrary";
import {
  addStateDiagramState,
  groupStatesIntoComposite,
  stateDiagramTemplate,
} from "../../../entities/state-diagram";
import { classDiagramTemplate } from "../../../entities/class-diagram";
import { erDiagramTemplate } from "../../../entities/er-diagram";
import { isWrittenDocument } from "../../../entities/flowchart";

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 30);

/** ファイルのテキストを、図に重ねる。 */
async function readInto(text: string, current?: StudioFile) {
  const imported = await importDiagramFile(text, "a.mmd");
  return mergeDiagramFile({ code: text, current, imported });
}

/** 画面で作った図を書き、読み直しても何も変わらず、ID もファイルに書けない情報も残ること。 */
async function expectStable(diagram: StudioFile) {
  const text = writeDiagramFileText(diagram);
  const { changes, diagram: merged } = await readInto(text, diagram);
  expect(toDiagramFileKey(merged)).toBe(toDiagramFileKey(diagram));
  expect(changes).toMatchObject({ added: 0, changed: 0, removed: 0 });
  // ほかのブラウザで初めて開いて書き直しても、同じテキストになる。
  const opened = Object.assign({}, (await readInto(text)).diagram, { title: diagram.title });
  const rewritten = writeDiagramFileText(opened, { diagram: opened, text });
  expect((await readInto(rewritten, opened)).changes).toMatchObject({
    added: 0,
    changed: 0,
    removed: 0,
  });
  return merged;
}

/** 開始と終了はファイルに名前がないので、ID が保たれることも確かめる。 */
function toBoxIds(diagram: StudioFile): readonly string[] {
  return diagram.type === "flowchart" || isWrittenDocument(diagram)
    ? []
    : toDiagramFileElements(diagram)
        .boxes.map((box) => box.id)
        .toSorted();
}

function toBoxPosition(diagram: StudioFile, id: string) {
  return diagram.type === "flowchart" || isWrittenDocument(diagram)
    ? undefined
    : toDiagramFileElements(diagram).boxes.find((box) => box.id === id)?.position;
}

function toStates(diagram: StudioFile) {
  return diagram.type === "state" ? diagram.stateModel.states : [];
}

describe("files of every diagram type", () => {
  it("reads back what it wrote after random edits of a state diagram", async () => {
    await assert(
      asyncProperty(arrayOf(stateEditArbitrary, { maxLength: 20 }), async (edits) => {
        const diagram = edits.reduce((current, edit) => edit.apply(current), stateDiagramTemplate);
        const merged = await expectStable(diagram);
        expect(toBoxIds(merged)).toEqual(toBoxIds(diagram));
      }),
      { endOnFailure: true, numRuns },
    );
  }, 300_000);

  it("keeps a composite state that holds only an unconnected end", async () => {
    const withEnd = addStateDiagramState(stateDiagramTemplate, {
      kind: "end",
      parentStateId: undefined,
    });
    const ends = toStates(withEnd).slice(-1);
    const stateIds = ends.map(({ id }) => id);
    const merged = await expectStable(groupStatesIntoComposite(withEnd, { stateIds }));
    expect(toStates(merged).map(({ kind }) => kind)).toContain("composite");
  });

  it("reads back what it wrote after random edits of a sequence diagram", async () => {
    await assert(
      asyncProperty(arrayOf(sequenceFragmentEditArbitrary, { maxLength: 16 }), async (edits) => {
        await expectStable(edits.reduce((current, edit) => edit(current), sequenceDiagramTemplate));
      }),
      { endOnFailure: true, numRuns },
    );
  }, 300_000);

  it.each([classDiagramTemplate, erDiagramTemplate, stateDiagramTemplate, sequenceDiagramTemplate])(
    "keeps the $type template unchanged",
    async (template) => {
      const merged = await expectStable(template);
      expect(merged.title).toBe(template.title);
    },
  );

  it.each([
    "flowchart LR",
    "sequenceDiagram",
    "classDiagram",
    "erDiagram",
    "stateDiagram-v2",
    '---\ntitle: "T"\n---\nclassDiagram\n  %% 空\n',
  ])("reads a diagram without contents: %s", async (text) => {
    const { diagram } = await readInto(text);
    expect((await readInto(writeDiagramFileText(diagram), diagram)).changes.changed).toBe(0);
  });

  it.each([...trickyDiagrams, ...unnamedDiagrams])(
    "keeps unusual names in $type",
    async (diagram) => {
      const merged = await expectStable(diagram);
      expect(merged.title).toBe(diagram.title);
    },
  );
});

describe("editing a file someone else wrote", () => {
  it.each(["class", "er", "sequence", "state"] as const)(
    "keeps the lines a %s diagram cannot hold",
    async (type) => {
      const text = handWrittenFiles[type];
      const { diagram } = await readInto(text);
      expect(moveDiagramFileText(text, diagram).startsWith(text.trimEnd())).toBe(true);
      const renamed = { ...diagram, title: "新しい名前" };
      const written = writeDiagramFileText(renamed, { diagram, text });
      const lines = written.split("\n").map((line) => line.trim());
      expect(lines).toEqual(expect.arrayContaining([...keptLines[type]]));
      const again = await readInto(written, renamed);
      expect(again.changes).toMatchObject({ added: 0, changed: 0, removed: 0 });
      expect(again.diagram.title).toBe("新しい名前");
    },
  );

  it.each(["注文", "注文 明細", "a-b", "class", "one", "Box~T~"])(
    "stays readable after a styled box is renamed to %s",
    async (name) => {
      const classText = `classDiagram\n  class User:::hot\n  style User fill:#f00\n  click User href "https://example.com/"\n  classDef hot fill:#0f0\n`;
      const erText = `erDiagram\n  USER:::hot {\n    string id\n  }\n  style USER fill:#f00\n  classDef hot fill:#0f0\n`;
      const classes = [{ attributes: [], id: "class_1", methods: [], name: "User", order: 1 }];
      const before: StudioFile = {
        ...classDiagramTemplate,
        classModel: { classes, relations: [] },
      };
      const renamed: StudioFile = {
        ...before,
        classModel: { classes: [{ ...classes[0], name }], relations: [] },
      };
      const written = writeDiagramFileText(renamed, { diagram: before, text: classText });
      expect((await readInto(written, renamed)).changes.changed).toBe(0);

      const er = (await readInto(erText)).diagram;
      const entity = { attributes: [], id: toBoxIds(er)[0], name, order: 1 };
      const renamedEr: StudioFile = {
        ...erDiagramTemplate,
        erModel: { entities: [entity], relationships: [] },
      };
      const writtenEr = writeDiagramFileText(renamedEr, { diagram: er, text: erText });
      expect((await readInto(writtenEr, renamedEr)).changes.changed).toBe(0);
    },
  );

  it("keeps notes in place when a class is added, and puts a new note near its class", async () => {
    const text =
      'classDiagram\n  class A\n  class B\n  note for A "a"\n  %% layout A 0 0\n  %% layout B 900 0\n  %% layout note:A 0 300\n';
    const { diagram } = await readInto(text);
    const next = await readInto(`${text}  note for B "b"\n`, diagram);
    expect(toBoxPosition(next.diagram, "note:A")).toEqual({ x: 0, y: 300 });
    expect(toBoxPosition(next.diagram, "note:B")?.x).toBeGreaterThan(700);
    expect(next.changes).toMatchObject({ changed: 0, removed: 0 });
  });

  it("puts a new class of a namespace near the other classes of the namespace", async () => {
    const text =
      "classDiagram\n  class B\n  namespace X {\n    class A\n  }\n  %% layout A 900 0\n  %% layout B 0 0\n";
    const { diagram } = await readInto(text);
    const next = await readInto(text.replace("class A\n", "class A\n    class C\n"), diagram);
    expect(toBoxPosition(next.diagram, "C")?.x).toBeGreaterThan(700);
    expect(toBoxPosition(next.diagram, "A")).toEqual({ x: 900, y: 0 });
    expect(next.changes).toMatchObject({ added: 1, changed: 0, removed: 0 });
  });

  it("reads a class diagram that has only a note", async () => {
    const { diagram } = await readInto('classDiagram\n  note "メモ"\n');
    expect(toBoxIds(await expectStable(diagram))).toEqual(["note:1"]);
  });

  it("places only new boxes, and reports what changed", async () => {
    const { diagram } = await readInto(handWrittenFiles.state);
    const next = await readInto(`${handWrittenFiles.state}  s1 --> 追加 : 次\n`, diagram);
    expect(next.changes).toMatchObject({ added: 2, changed: 0, nodeIds: ["追加"], removed: 0 });
    expect(toDiagramFileKey(next.diagram)).toContain(toDiagramFileKey(diagram).split("\n").at(-1));
  });

  it.each([
    ["box", "  box 青\n  participant A\n  end\n  A->>A: x", "box"],
    ["rect", "  rect rgb(1,2,3)\n  A->>B: x\n  end", "rect"],
    ["create", "  A->>A: x\n  create participant B\n  A->>B: y", "create"],
    ["activation", "  A->>+B: x\n  alt y\n  B-->>-A: z\n  end", "活性化"],
  ])("refuses a sequence diagram with %s instead of dropping it", async (_name, body, reason) => {
    await expect(readInto(`sequenceDiagram\n${body}`)).rejects.toThrow(reason);
  });
});
