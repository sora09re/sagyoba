import type { FileWriteResult } from "#shared/sync-protocol.ts";
import type { FileVersion } from "#shared/synced-file.ts";
import { FileTextSchema, type FileText } from "#shared/values.ts";
import type { Entry, FileSyncHost } from "./file-sync-entry";

/** 画面で直した元のテキストを、書いた結果。changed は、直しているあいだにファイルが変わっていた。 */
export type SourceWriteResult =
  | { readonly kind: "busy" | "changed" | "written" }
  | { readonly kind: "failed" | "invalid"; readonly message: string };

/** 画面で直した元のテキスト。図には、書けてから重ねる。 */
export type SentSource = {
  readonly finish: (result: SourceWriteResult) => void;
  readonly text: FileText;
};

type SourceEdit = {
  readonly canSend: () => boolean;
  readonly next: string;
  readonly shown: string;
};

/** 元のテキストを送り、結果を待つ。読めないテキストや、ほかで変わったファイルには書かない。 */
export async function sendSource(
  host: Pick<FileSyncHost, "importText" | "sendWrite">,
  entry: Entry | undefined,
  { canSend, next, shown }: SourceEdit,
): Promise<SourceWriteResult> {
  if (entry === undefined) return { kind: "busy" };
  const message = await readProblem(host, next, entry.name);
  if (message !== undefined) return { kind: "invalid", message };
  // 読んでいるあいだに変わることもあるので、送る直前に確かめる。
  if (!canSend() || isBusy(entry)) return { kind: "busy" };
  if (entry.remote?.text !== shown) return { kind: "changed" };
  const text = FileTextSchema.parse(next);
  const baseRevision = entry.remote.revision;
  return new Promise((finish) => {
    entry.inFlight = { finish, text };
    host.sendWrite({ baseRevision, name: entry.name, text });
  });
}

/** 図やノートとして読めない理由。読めれば undefined。 */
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

/** ほかの書き込みを待っているか、止まっている。読めないファイルは、ここで直せるように書ける。 */
function isBusy({ inFlight, problem }: Entry): boolean {
  return inFlight !== undefined || (problem !== undefined && problem.kind !== "invalid");
}

/** 書いた結果から分かる、今ディスクにあるファイル。先に変わっていたら、そのファイル。 */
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
