import { expect, it } from "vite-plus/test";
import { classDiagramTemplate } from "@/entities/class-diagram/@x/studio-file";
import { erDiagramTemplate } from "@/entities/er-diagram/@x/studio-file";
import { stateDiagramTemplate } from "@/entities/state-diagram/@x/studio-file";
import { readStoredFile } from "./stored-file";

it.each([classDiagramTemplate, erDiagramTemplate, stateDiagramTemplate])(
  "reads a saved $type diagram",
  (diagram) => {
    // 0.1.53 までの図は、読み込んだときの Mermaid も source に持っていた。
    const saved = { ...diagram, source: "classDiagram" };

    expect(readStoredFile(saved)).toEqual(saved);
  },
);

it.each([
  { ...classDiagramTemplate, classModel: undefined },
  { ...erDiagramTemplate, erModel: { entities: [] } },
  { ...stateDiagramTemplate, stateModel: [] },
  { ...classDiagramTemplate, type: "er" },
])("ignores a saved $type diagram without its own model", (saved) => {
  expect(readStoredFile(saved)).toBeUndefined();
});
