import type { MindmapArrangement, MindmapDiagram, MindmapModel } from "./types";

const arrangementLine = "  %% sagyoba-layout: right";
const arrangementLinePattern = /^[ \t]*%%[ \t]*sagyoba-layout:(.*)(?:\r?\n|$)/gmu;
const headerLinePattern = /^[ \t]*mindmap\b(?![ \t]*:).*$/mu;

export function toMindmapArrangement({ arrangement }: MindmapModel): MindmapArrangement {
  return arrangement ?? "both";
}

export function arrangeMindmap(
  diagram: MindmapDiagram,
  arrangement: MindmapArrangement,
): MindmapDiagram {
  const { mindmapModel } = diagram;
  if (arrangement === toMindmapArrangement(mindmapModel)) return diagram;
  const { arrangement: _previous, ...rest } = mindmapModel;
  return { ...diagram, mindmapModel: arrangement === "both" ? rest : { ...rest, arrangement } };
}

export function readMindmapArrangement(code: string): Pick<MindmapModel, "arrangement"> {
  const [first] = code.matchAll(arrangementLinePattern);
  return first?.[1].trim() === "right" ? { arrangement: "right" } : {};
}

export function toMindmapArrangementLines(model: MindmapModel): readonly string[] {
  return toMindmapArrangement(model) === "right" ? [arrangementLine] : [];
}

export function removeMindmapArrangementLines(text: string): string {
  return text.replaceAll(arrangementLinePattern, "");
}

export function writeMindmapArrangement(text: string, model: MindmapModel): string {
  if (toMindmapArrangement(readMindmapArrangement(text)) === toMindmapArrangement(model)) {
    return text;
  }
  const lineBreak = text.includes("\r\n") ? "\r\n" : "\n";
  return removeMindmapArrangementLines(text).replace(headerLinePattern, (header) =>
    [header, ...toMindmapArrangementLines(model)].join(lineBreak),
  );
}
