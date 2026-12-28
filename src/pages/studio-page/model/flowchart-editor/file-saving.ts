import type { StudioFile, StudioFileRepository } from "../../../../entities/studio-file";
import type { SessionController } from "../file-sync/session-controller";

type FileSaverInput = Pick<SessionController, "changesNotice" | "session"> & {
  readonly onSaved: (saved: StudioFile) => void;
  readonly repository: StudioFileRepository;
};

/** 編集した図を保存し、画面とファイルに反映する。 */
export function createFileSaver({ changesNotice, onSaved, repository, session }: FileSaverInput) {
  return async <TDiagram extends StudioFile>(diagram: TDiagram): Promise<TDiagram> => {
    // ファイルから届いた変更の保存もここを通るが、その知らせは保存の後に出る。
    changesNotice.markEdited(diagram.id);
    const savedDiagram = await repository.save(diagram);

    onSaved(savedDiagram);
    session.notifySaved(savedDiagram);
    return savedDiagram;
  };
}
