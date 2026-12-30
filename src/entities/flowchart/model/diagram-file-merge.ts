import { classDiagramFileFormat } from "./class-diagram-file";
import {
  matchElements,
  type DiagramFileElements,
  type DiagramFileFormat,
  type FileBox,
  type FileLink,
} from "./diagram-file-format";
import { placeFileBoxes } from "./diagram-file-positions";
import { generateDiagramMermaid } from "./diagram-mermaid";
import { erDiagramFileFormat } from "./er-diagram-file";
import { keepEdgeIds, mergeFlowchartFile, type FlowchartChanges } from "./flowchart-file-merge";
import { mindmapFileFormat } from "./mindmap-file";
import { sequenceDiagramFileFormat } from "./sequence-diagram-file";
import { stateDiagramFileFormat } from "./state-diagram-file";
import {
  isWrittenDocument,
  type StudioFile,
  type SequenceDiagram,
  type TextDiagram,
  type WrittenDocument,
} from "./types";
import { isUntitledImport } from "./untitled-import";

type MergeInput<TDiagram> = {
  readonly code: string;
  readonly current: StudioFile | undefined;
  readonly imported: TDiagram;
};

type MergeResult = { readonly changes: FlowchartChanges; readonly diagram: StudioFile };

/** ファイルから読んだ図を、今の図に重ねる。図の種類が変わっていたら、読んだ図に入れ替える。 */
export function mergeDiagramFile({ code, current, imported }: MergeInput<StudioFile>): MergeResult {
  if (isWrittenDocument(imported)) return mergeWritten(toSameType(current, imported), imported);
  if (imported.type === "flowchart")
    return mergeFlowchartFile({ code, current: toSameType(current, imported), imported });
  if (imported.type === "sequence")
    return mergeWithFormat(sequenceDiagramFileFormat, { code, current, imported });
  if (imported.type === "class")
    return mergeWithFormat(classDiagramFileFormat, { code, current, imported });
  if (imported.type === "er")
    return mergeWithFormat(erDiagramFileFormat, { code, current, imported });
  if (imported.type === "mindmap")
    return mergeWithFormat(mindmapFileFormat, { code, current, imported });
  return mergeWithFormat(stateDiagramFileFormat, { code, current, imported });
}

function toSameType<TFile extends StudioFile>(
  current: StudioFile | undefined,
  imported: TFile,
): TFile | undefined {
  const isSameType = (file: StudioFile | undefined): file is TFile => file?.type === imported.type;
  return isSameType(current) ? current : undefined;
}

/** ノートと HTML には箱や線がないので、文が変わったことだけを知らせる。 */
function mergeWritten(current: StudioFile | undefined, imported: WrittenDocument): MergeResult {
  const isChanged =
    current !== undefined && isWrittenDocument(current) && current.text !== imported.text;
  return {
    changes: {
      added: 0,
      changed: isChanged ? 1 : 0,
      edgeIds: [],
      groupIds: [],
      nodeIds: [],
      removed: 0,
    },
    diagram: imported,
  };
}

/** まだ重ねていないファイルの図の ID を、今の図とそろえる。 */
export function alignDiagramFile(
  current: StudioFile | undefined,
  imported: StudioFile,
): StudioFile {
  if (isWrittenDocument(imported)) return imported;
  if (imported.type !== "flowchart") {
    return mergeDiagramFile({ code: "", current, imported }).diagram;
  }
  return {
    ...imported,
    edges: keepEdgeIds(current?.type === "flowchart" ? current.edges : [], imported.edges),
  };
}

/** フローチャート以外の図を、ファイルに書く箱と線に分ける。group が、ファイルに書く名前になる。 */
export function toDiagramFileElements(diagram: SequenceDiagram | TextDiagram): DiagramFileElements {
  if (diagram.type === "sequence") return toElements(sequenceDiagramFileFormat, diagram);
  if (diagram.type === "class") return toElements(classDiagramFileFormat, diagram);
  if (diagram.type === "er") return toElements(erDiagramFileFormat, diagram);
  if (diagram.type === "mindmap") return toElements(mindmapFileFormat, diagram);
  return toElements(stateDiagramFileFormat, diagram);
}

function toElements<TDiagram>(
  format: DiagramFileFormat<TDiagram>,
  diagram: TDiagram,
): DiagramFileElements {
  return { boxes: format.toBoxes(diagram), links: format.toLinks(diagram) };
}

const noElements: DiagramFileElements = { boxes: [], links: [] };

function mergeWithFormat<TDiagram extends SequenceDiagram | TextDiagram>(
  format: DiagramFileFormat<TDiagram>,
  input: MergeInput<TDiagram>,
): MergeResult {
  const { code, imported } = input;
  const current = toSameType(input.current, imported);
  const before = current === undefined ? noElements : toElements(format, current);
  const file = toElements(format, imported);
  const rebuiltWithFileTitle = format.rebuild({
    boxes: matchElements(before.boxes, file.boxes),
    current,
    imported,
    links: matchElements(before.links, file.links),
  });
  // タイトルを書いていないファイルなら、今のタイトルのままにする。
  const rebuilt =
    current !== undefined && isUntitledImport(imported)
      ? { ...rebuiltWithFileTitle, title: current.title }
      : rebuiltWithFileTitle;
  const diagram = format.withPositions(
    rebuilt,
    placeFileBoxes(toElements(format, rebuilt), before.boxes, code),
  );
  const changes = toChanges(before, toElements(format, diagram));
  // 並べ替えやタイトルだけの変更も、変わったと知らせる。
  const isOnlyRearranged =
    current !== undefined &&
    changes.added + changes.changed + changes.removed === 0 &&
    (current.title !== diagram.title ||
      generateDiagramMermaid(current) !== generateDiagramMermaid(diagram));

  return { changes: isOnlyRearranged ? { ...changes, changed: 1 } : changes, diagram };
}

function toChanges(before: DiagramFileElements, after: DiagramFileElements): FlowchartChanges {
  const boxes = compare(before.boxes, after.boxes);
  const links = compare(before.links, after.links);
  return {
    added: boxes.added + links.added,
    changed: boxes.changed + links.changed,
    edgeIds: links.ids,
    groupIds: [],
    nodeIds: boxes.ids,
    removed: boxes.removed + links.removed,
  };
}

function compare(before: readonly (FileBox | FileLink)[], after: readonly (FileBox | FileLink)[]) {
  const contents = new Map(before.map((element) => [element.id, toContent(element)]));
  const afterIds = new Set(after.map((element) => element.id));
  const added = after.filter((element) => !contents.has(element.id));
  const changed = after.filter(
    (element) => contents.has(element.id) && contents.get(element.id) !== toContent(element),
  );
  return {
    added: added.length,
    changed: changed.length,
    ids: [...added, ...changed].map((element) => element.id),
    removed: before.filter((element) => !afterIds.has(element.id)).length,
  };
}

function toContent(element: FileBox | FileLink): string {
  const position = "position" in element ? element.position : undefined;
  return position === undefined
    ? element.text
    : `${element.text}\n${Math.round(position.x)} ${Math.round(position.y)}`;
}
