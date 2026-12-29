import { t } from "../../../../shared/lib/i18n";
import { Text } from "@mantine/core";
import type { UnreadableFile } from "../../model/file-sync/unreadable-files";

const noList = undefined;

/** フォルダにあるが、図として読めないファイル。直すと、上の一覧に図として出る。 */
export function UnreadableFileList({ files }: { readonly files: readonly UnreadableFile[] }) {
  return files.length === 0 ? (
    noList
  ) : (
    <section aria-label={t("読めないファイル")} className="unreadable-files">
      <Text fw={600} size="xs">
        {t("読めないファイル")}
      </Text>
      <ul>
        {files.map(({ message, name }) => (
          <li key={name}>
            <span>{name}</span>
            <span className="unreadable-file-reason">{message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
