import type { FileLayout, Subfolder } from "#shared/folders.ts";
import { toParentFolder } from "#shared/folders.ts";
import type { StudioFileSummary } from "../../../../entities/flowchart";
import { toFileName } from "../file-sync/file-identity";

/** 「10月」を「2月」より後に並べる。 */
const { compare: compareNames } = new Intl.Collator([], { numeric: true });

/** 一覧に出すフォルダ1つ。 */
export type FolderNode = {
  readonly files: readonly StudioFileSummary[];
  readonly folders: readonly FolderNode[];
  /** 中に何もないか。画面に出ないファイルが入っていれば false。 */
  readonly isEmpty: boolean;
  readonly name: string;
  readonly path: Subfolder;
};

export type FileTree = Pick<FolderNode, "files" | "folders">;

/** 名前を入力しているフォルダ。create は、parent の中に新しく作る。 */
export type FolderNaming =
  | { readonly kind: "create"; readonly parent: Subfolder | undefined }
  | { readonly kind: "rename"; readonly path: Subfolder };

/** 図の ID から、入っているフォルダを引く関数を作る。直下のものと、ファイルのないものは undefined。 */
export function createFolderFinder(
  layout: FileLayout | undefined,
): (id: string) => Subfolder | undefined {
  const folders = new Map(layout?.places.map(({ folder, name }) => [name, folder]));
  return (id) => {
    const name = toFileName(id);
    return name === undefined ? undefined : folders.get(name);
  };
}

/** ファイルをフォルダごとに分ける。ファイルの順番は変えず、フォルダは名前の順に並べる。 */
export function toFileTree(
  files: readonly StudioFileSummary[],
  layout: FileLayout | undefined,
): FileTree {
  const findFolder = createFolderFinder(layout);
  const byFolder = groupBy(files, ({ id }) => findFolder(id));
  const childrenOf = groupBy(layout?.folders ?? [], ({ path }) => toParentFolder(path));
  const toNodes = (parent?: Subfolder): readonly FolderNode[] =>
    (childrenOf.get(parent) ?? [])
      .map(({ isEmpty, path }) => ({
        files: byFolder.get(path) ?? [],
        folders: toNodes(path),
        isEmpty,
        name: toFolderName(path),
        path,
      }))
      .toSorted((left, right) => compareNames(left.name, right.name));
  return {
    files: files.filter(({ id }) => findFolder(id) === undefined),
    folders: toNodes(),
  };
}

function groupBy<Item, Key>(
  items: readonly Item[],
  toKey: (item: Item) => Key,
): ReadonlyMap<Key, readonly Item[]> {
  const groups = new Map<Key, Item[]>();
  for (const item of items) {
    const key = toKey(item);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [item]);
    else group.push(item);
  }
  return groups;
}

export function toFolderName(path: Subfolder): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** フォルダと、その中のフォルダに入っている、全部のファイル。 */
export function toFilesInside({ files, folders }: FileTree): readonly StudioFileSummary[] {
  return [...files, ...folders.flatMap((folder) => toFilesInside(folder))];
}
