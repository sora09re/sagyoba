import { SyncedFileNameSchema, type FolderKey, type SyncedFileName } from "#shared/values.ts";

const fileIdPrefix = "file:";

export function toSyncedFileId(directoryKey: FolderKey | undefined, name: string): string {
  return `${toDirectoryPrefix(directoryKey)}${name}`;
}

function toDirectoryPrefix(directoryKey: FolderKey | undefined): string {
  return `${fileIdPrefix}${directoryKey ?? ""}:`;
}

export function toFileName(id: string): SyncedFileName | undefined {
  if (!id.startsWith(fileIdPrefix)) return undefined;
  return SyncedFileNameSchema.safeParse(id.slice(id.indexOf(":", fileIdPrefix.length) + 1)).data;
}

export function toSyncedFileName(
  id: string,
  directoryKey: FolderKey | undefined,
): SyncedFileName | undefined {
  return directoryKey !== undefined && id.startsWith(toDirectoryPrefix(directoryKey))
    ? toFileName(id)
    : undefined;
}

export function isListed(id: string, directoryKey: FolderKey | undefined): boolean {
  return (
    directoryKey === undefined ||
    !id.startsWith(fileIdPrefix) ||
    id.startsWith(toDirectoryPrefix(directoryKey))
  );
}
