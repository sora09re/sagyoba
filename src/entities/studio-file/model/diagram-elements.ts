import { isWrittenDocument, type WrittenDocument } from "./written-document";
import { readDiffDocument } from "@/entities/diff-document/@x/studio-file";
import { toDiagramFileElements } from "./diagram-file-merge";
import { toFileKind } from "./file-kind";
import { toTableText, type TableDocument, readTable } from "@/entities/table/@x/studio-file";
import type { StudioFile } from "./types";
import { readKanban } from "@/entities/kanban/@x/studio-file";
import type { DiffFile } from "#shared/diff-text.ts";

/** name は、AI がファイルの中で見つけられる、ファイルに書いた名前。 */
type NamedElement = { readonly id: string; readonly label: string; readonly name: string };

type NamedLink = {
  readonly from: string;
  readonly id: string;
  readonly label: string;
  readonly to: string;
};

export type DiagramElements = {
  readonly boxes: readonly NamedElement[];
  /** 差分の中のファイル。差分でなければ undefined。 */
  readonly diffFiles?: readonly DiffFile[];
  readonly groups: readonly NamedElement[];
  readonly links: readonly NamedLink[];
};

/** 図の箱・グループ・線を、ファイルに書いた名前で表す。 */
export function toDiagramElements(diagram: StudioFile): DiagramElements {
  if (diagram.type === "diff") {
    return { boxes: [], diffFiles: readDiffDocument(diagram), groups: [], links: [] };
  }
  if (diagram.type === "table") return { boxes: toRows(diagram), groups: [], links: [] };
  if (isWrittenDocument(diagram)) return { boxes: toCards(diagram), groups: [], links: [] };
  if (diagram.type === "flowchart") {
    return {
      boxes: diagram.nodes.map(({ id, label }) => ({ id, label, name: id })),
      groups: (diagram.groups ?? []).map(({ id, label }) => ({ id, label, name: id })),
      links: diagram.edges.map(({ from, id, label, to }) => ({
        from: from.id,
        id,
        label,
        to: to.id,
      })),
    };
  }
  const { boxes, links } = toDiagramFileElements(diagram);
  const names = new Map(boxes.map((box) => [box.id, box.group] as const));
  return {
    boxes: boxes.map(({ group, id, label }) => ({ id, label, name: group })),
    groups: [],
    links: links.map(({ id, label, sourceId, targetId }) => ({
      from: names.get(sourceId) ?? sourceId,
      id,
      label,
      to: names.get(targetId) ?? targetId,
    })),
  };
}

/** カンバンのカード。ファイルに ID はないので、カードの1行目の文で指す。 */
function toCards(document: WrittenDocument): readonly NamedElement[] {
  if (toFileKind(document) !== "kanban") return [];
  return readKanban(document.text.replaceAll("\r\n", "\n"))
    .flatMap(({ cards }) => cards)
    .map(({ id, title }) => ({ id, label: title, name: title }));
}

/** 表の行。ファイルに ID はないので、1列目の値で指す。値のない行は指せない。 */
function toRows(document: TableDocument): readonly NamedElement[] {
  return readTable(toTableText(document)).rows.flatMap(({ cells, id, writtenName }) =>
    writtenName === "" ? [] : [{ id, label: cells[0], name: writtenName }],
  );
}
