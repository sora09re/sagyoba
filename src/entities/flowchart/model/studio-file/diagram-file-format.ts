import type { FlowSize } from "../flowchart/flowchart-node-geometry";
import type { TextDiagramPosition } from "./types";

/** ファイルに書く要素。text が同じなら、ファイルの上では同じもの。 */
type FileElement = {
  /** 中身が変わっても同じものとみなす鍵。箱ならファイルに書く名前、線ならつなぐ2つ。 */
  readonly group: string;
  readonly id: string;
  readonly label: string;
  readonly text: string;
};

export type FileBox = FileElement & {
  readonly parentId?: string;
  /** 位置の行に書く位置。図の中で位置を持たないもの（参加者や、中身で決まる枠）にはない。 */
  readonly position?: TextDiagramPosition;
  readonly size?: FlowSize;
};

export type FileLink = FileElement & { readonly sourceId: string; readonly targetId: string };

export type DiagramFileElements = {
  readonly boxes: readonly FileBox[];
  readonly links: readonly FileLink[];
};

/** 読み込んだ要素が、今の図のどれにあたるか。isSame なら、今の図のものをそのまま使える。 */
type ElementMatch = { readonly id: string; readonly isSame: boolean };
export type ElementMatches = ReadonlyMap<string, ElementMatch>;

export type RebuildInput<TDiagram> = {
  readonly boxes: ElementMatches;
  readonly current: TDiagram | undefined;
  readonly imported: TDiagram;
  readonly links: ElementMatches;
};

/** 図の種類ごとの、ファイルとの突き合わせ方。 */
export type DiagramFileFormat<TDiagram> = {
  /** 読み込んだ図を、今の図の ID と、ファイルに書けない情報を引き継いで作り直す。 */
  readonly rebuild: (input: RebuildInput<TDiagram>) => TDiagram;
  readonly toBoxes: (diagram: TDiagram) => readonly FileBox[];
  readonly toLinks: (diagram: TDiagram) => readonly FileLink[];
  readonly withPositions: (
    diagram: TDiagram,
    positions: ReadonlyMap<string, TextDiagramPosition>,
  ) => TDiagram;
};

/** 読み込んだ要素を、中身が同じもの、鍵が同じものの順に、今の図の要素と組にする。 */
export function matchElements(
  current: readonly FileElement[],
  imported: readonly FileElement[],
): ElementMatches {
  const rest = [...current];
  const take = (matches: (element: FileElement) => boolean): FileElement | undefined => {
    const index = rest.findIndex((element) => matches(element));
    return index === -1 ? undefined : rest.splice(index, 1)[0];
  };
  const same = imported.map((element) =>
    take((candidate) => candidate.group === element.group && candidate.text === element.text),
  );
  const found = imported.map(
    (element, index) => same[index] ?? take((candidate) => candidate.group === element.group),
  );
  const usedIds = new Set(current.map((element) => element.id));

  return new Map(
    imported.map((element, index) => [
      element.id,
      {
        id: found[index]?.id ?? takeUnusedId(element.id, usedIds),
        isSame: same[index] !== undefined,
      },
    ]),
  );
}

function takeUnusedId(id: string, usedIds: Set<string>): string {
  let unusedId = id;
  for (let index = 2; usedIds.has(unusedId); index += 1) unusedId = `${id}_${index}`;
  usedIds.add(unusedId);
  return unusedId;
}

/** 読み込んだ要素を今の図の ID にする。中身が同じなら今の図のものを使い、changes だけを書き換える。 */
export function reuseElement<TElement extends { readonly id: string }>(
  element: TElement,
  current: readonly TElement[] | undefined,
  matches: ElementMatches,
  changes: Partial<TElement> = {},
): TElement {
  const match = matches.get(element.id);
  if (match === undefined) return { ...element, ...changes };
  const reused = match.isSame ? current?.find((candidate) => candidate.id === match.id) : undefined;
  return { ...(reused ?? element), id: match.id, ...changes };
}

export function toMatchedId(id: string, matches: ElementMatches): string {
  return matches.get(id)?.id ?? id;
}

export function applyPosition<TElement extends { readonly id: string }>(
  element: TElement,
  positions: ReadonlyMap<string, TextDiagramPosition>,
): TElement {
  const position = positions.get(element.id);
  return position === undefined ? element : { ...element, position };
}

/** 位置の行に書く箱の名前。位置の行は空白で区切るので、名前の空白は「_」にする。 */
export function toLayoutId(box: FileBox): string {
  return box.group.replaceAll(/\s/gu, "_");
}
