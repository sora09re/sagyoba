import type { FileWriteResult } from "#shared/sync-protocol.ts";
import type { FileVersion } from "#shared/synced-file.ts";
import { FileTextSchema } from "#shared/values.ts";
import type { Entry, FileSyncHost, SentSource, SourceWriteResult } from "./file-sync-entry";

export type { SentSource, SourceWriteResult } from "./file-sync-entry";

type SourceEdit = {
  readonly canSend: () => boolean;
  readonly next: string;
  readonly shown: string;
};

export async function sendSource(
  host: Pick<FileSyncHost, "importText" | "sendWrite">,
  entry: Entry | undefined,
  { canSend, next, shown }: SourceEdit,
): Promise<SourceWriteResult> {
  if (entry === undefined) return { kind: "busy" };
  const message = await readProblem(host, next, entry.name);
  if (message !== undefined) return { kind: "invalid", message };
  if (!canSend() || isBusy(entry)) return { kind: "busy" };
  if (entry.remote?.text !== shown) return { kind: "changed" };
  const text = FileTextSchema.parse(next);
  const baseRevision = entry.remote.revision;
  return new Promise((finish) => {
    entry.inFlight = { finish, text };
    host.sendWrite({ baseRevision, name: entry.name, text });
  });
}

async function readProblem(
  host: Pick<FileSyncHost, "importText">,
  text: string,
  name: string,
): Promise<string | undefined> {
  try {
    await host.importText(text, name);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function isBusy({ inFlight, problem }: Entry): boolean {
  return inFlight !== undefined || (problem !== undefined && problem.kind !== "invalid");
}

export function toSentFile(
  entry: Entry,
  { text }: Pick<SentSource, "text">,
  result: FileWriteResult,
): FileVersion | undefined {
  if (result.kind === "failed") return undefined;
  entry.remote =
    result.kind === "written" ? { name: entry.name, revision: result.revision, text } : result.file;
  return entry.remote;
}

export function toSourceResult({ text }: SentSource, result: FileWriteResult): SourceWriteResult {
  if (result.kind === "failed") return { kind: "failed", message: result.message };
  const isWritten = result.kind === "written" || result.file?.text === text;
  return { kind: isWritten ? "written" : "changed" };
}
