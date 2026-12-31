import { readdir } from "node:fs/promises";
import path from "node:path";
import { maxFolderDepth, toChildFolder, toComparableName } from "#shared/folders.ts";
import { loopInOrder } from "#shared/in-order.ts";
import type { ComparableName, FileLayout, FilePlace, Subfolder } from "#shared/folders.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import type { SyncedFileName } from "#shared/values.ts";

/** 読むフォルダの数の上限。大きなプロジェクトのフォルダを開いても、止まらないようにする。 */
const maxFolders = 300;

/** Mac の Finder が、フォルダを開いただけで作るファイル。 */
export const finderFile = ".DS_Store";

/** フォルダ1つの中身。 */
interface Listing {
  readonly files: readonly SyncedFileName[];
  readonly isEmpty: boolean;
  readonly subfolders: readonly Subfolder[];
}

interface FolderListing extends Listing {
  readonly folder: Subfolder | undefined;
}

/** 読めないフォルダなら undefined。 */
const readFolder = async (
  directory: string,
  folder: Subfolder | undefined,
): Promise<Listing | undefined> => {
  // 図のフォルダが読めなければ止める。中のフォルダは、読めないものや消えたものを飛ばす。
  const entries = await readdir(path.join(directory, folder ?? ""), { withFileTypes: true }).catch(
    (error: unknown) => {
      if (folder === undefined) {
        throw error;
      }
    },
  );
  // 別のリポジトリの中は読まない。
  if (
    entries === undefined ||
    (folder !== undefined && entries.some(({ name }) => name === ".git"))
  ) {
    return undefined;
  }
  // シンボリックリンクは isDirectory にならないので、フォルダの外へは出ない。
  const subfolders = entries.flatMap((entry) =>
    entry.isDirectory() ? (toChildFolder(folder, entry.name) ?? []) : [],
  );
  return {
    files: entries
      .filter((entry) => entry.isFile())
      .map(({ name }) => name)
      .toSorted()
      .flatMap((name) => SyncedFileNameSchema.safeParse(name).data ?? []),
    isEmpty: entries.every(({ name }) => name === finderFile),
    subfolders: subfolders.toSorted(),
  };
};

/** 浅い所から順に読む。同じ名前のファイルは、浅いほうを使う。 */
const readAll = async (directory: string): Promise<readonly FolderListing[]> => {
  const found: FolderListing[] = [];
  let level: readonly (Subfolder | undefined)[] = [undefined];
  let depth = 0;
  await loopInOrder(async () => {
    if (depth > maxFolderDepth || level.length === 0) {
      return { done: true, value: undefined };
    }
    // 浅い所を読むまで、次に読むフォルダが分からない。
    const read = await Promise.all(
      level.map(async (folder): Promise<readonly FolderListing[]> => {
        const listing = await readFolder(directory, folder);
        return listing === undefined ? [] : [{ ...listing, folder }];
      }),
    );
    const listings = read.flat();
    found.push(...listings);
    level = listings
      .flatMap(({ subfolders }) => subfolders)
      .slice(0, Math.max(0, maxFolders - found.length));
    depth += 1;
    return { done: false };
  });
  return found;
};

/**
 * フォルダと、ファイルの置き場所を読む。
 * 置き場所はどこにも記録せず、毎回ディスクを見る。AI や Finder がファイルを動かしても、記録とずれることがない。
 */
export const createLayoutReader = (directory: string): (() => Promise<FileLayout>) => {
  /** 前に見たときの置き場所。同じ名前のファイルが増えても、コメントの付く相手が変わらないよう、前からあるほうを使う。 */
  let known: ReadonlyMap<SyncedFileName, Subfolder | undefined> = new Map();

  return async (): Promise<FileLayout> => {
    const listings = await readAll(directory);
    const all = listings.flatMap(({ files, folder }) => files.map((name) => ({ folder, name })));
    const isKnown = ({ folder, name }: FilePlace) => known.has(name) && known.get(name) === folder;
    const taken = new Map<ComparableName, Subfolder | undefined>();
    const places: FilePlace[] = [];
    const repeated: FilePlace[] = [];
    for (const place of [...all.filter(isKnown), ...all.filter((other) => !isKnown(other))]) {
      const key = toComparableName(place.name);
      // 1つのフォルダに大文字と小文字だけが違う名前が並ぶ PC では、どちらも使える。
      if (taken.has(key) && taken.get(key) !== place.folder) {
        repeated.push(place);
      } else {
        taken.set(key, place.folder);
        places.push(place);
      }
    }
    known = new Map(places.map(({ folder, name }) => [name, folder]));
    return {
      folders: listings.flatMap(({ folder, isEmpty }) =>
        folder === undefined ? [] : [{ isEmpty, path: folder }],
      ),
      places: places.toSorted((left, right) => (left.name < right.name ? -1 : 1)),
      repeated,
    };
  };
};
