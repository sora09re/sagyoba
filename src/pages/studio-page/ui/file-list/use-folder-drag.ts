import { useState, type DragEvent } from "react";
import {
  isInFolder,
  toChildFolder,
  toParentFolder,
  type FolderChange,
  type Subfolder,
} from "#shared/folders.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { toFolderName } from "../../model/workspace/file-tree";

type DraggedItem =
  | { readonly folder: Subfolder | undefined; readonly kind: "file"; readonly name: SyncedFileName }
  | { readonly kind: "folder"; readonly path: Subfolder };

/** 今、上にあるフォルダ。folder が undefined なら、図のフォルダの直下。 */
type DropPlace = { readonly folder: Subfolder | undefined };

export type FolderDrag = ReturnType<typeof useFolderDrag>;

/** ファイルとフォルダをドラッグして、フォルダへ移す。 */
export function useFolderDrag(canChange: boolean, onDrop: (change: FolderChange) => void) {
  const [dragged, setDragged] = useState<DraggedItem>();
  const [place, setPlace] = useState<DropPlace>();
  const end = () => {
    setDragged(undefined);
    setPlace(undefined);
  };

  return {
    isDropPlace: (folder: Subfolder | undefined) => place !== undefined && place.folder === folder,
    toDragProps: (item: DraggedItem) => ({
      draggable: canChange,
      onDragEnd: end,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        // フォルダの中のものを引いたときに、フォルダごと動かさない。
        event.stopPropagation();
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(
          "text/plain",
          item.kind === "file" ? item.name : toFolderName(item.path),
        );
        setDragged(item);
      },
    }),
    toDropProps: (folder: Subfolder | undefined) => ({
      onDragLeave: ({ currentTarget, relatedTarget }: DragEvent<HTMLElement>) => {
        const isInside = relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
        if (!isInside) setPlace(undefined);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        // ほかから持ってきた文やファイルは受け取らない。
        if (dragged === undefined) return;
        // 中のフォルダの上にあるときに、外のフォルダへ入れない。
        event.stopPropagation();
        if (toDropChange(dragged, folder) === undefined) {
          setPlace(undefined);
          return;
        }
        event.preventDefault();
        if (place === undefined || place.folder !== folder) setPlace({ folder });
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (dragged === undefined) return;
        event.stopPropagation();
        event.preventDefault();
        const change = toDropChange(dragged, folder);
        if (change !== undefined) onDrop(change);
        end();
      },
    }),
  };
}

/** そこで離したときの変更。もうそこにあるか、自分の中へ入れようとしていれば undefined。 */
function toDropChange(item: DraggedItem, target: Subfolder | undefined): FolderChange | undefined {
  if (item.kind === "file")
    return item.folder === target
      ? undefined
      : { action: "move-file", folder: target, name: item.name };
  if (toParentFolder(item.path) === target || isInFolder(target, item.path)) return undefined;
  const to = toChildFolder(target, toFolderName(item.path));
  return to === undefined ? undefined : { action: "move-folder", from: item.path, to };
}
