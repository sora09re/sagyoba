import type { StudioFile, StudioFileSummary } from "./types";

export type StudioFileRepository = {
  readonly createFromTemplate: (input: CreateStudioFileInput) => Promise<StudioFile>;
  readonly delete: (id: string) => Promise<void>;
  readonly get: (id: string) => Promise<StudioFile | undefined>;
  readonly list: () => Promise<readonly StudioFileSummary[]>;
  readonly save: <TDiagram extends StudioFile>(diagram: TDiagram) => Promise<TDiagram>;
};

export type CreateStudioFileInput = {
  /** 決めた ID で作るとき（同期するファイルの図）。なければ新しい ID にする。 */
  readonly id?: string;
  readonly template: StudioFile;
  readonly title: string;
};
