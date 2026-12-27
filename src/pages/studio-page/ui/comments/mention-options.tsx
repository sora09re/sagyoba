import { Combobox } from "@mantine/core";
import { t } from "../../../../shared/lib/i18n";
import type { MentionCandidate } from "./use-mention-list";

type MentionOptionsProps = {
  readonly activeIndex: number;
  readonly candidates: readonly MentionCandidate[];
  readonly label: string;
  readonly optionId: string;
};

/** @ を打つと出る一覧の中身。AI とファイルを分けて並べる。 */
export function MentionOptions({ label, ...group }: MentionOptionsProps) {
  return (
    <Combobox.Options aria-label={label}>
      <MentionGroup {...group} isFile={false} label={t("AI")} />
      <MentionGroup {...group} isFile label={t("ファイル")} />
    </Combobox.Options>
  );
}

/** 一覧の中の、AI かファイルのまとまり。 */
function MentionGroup({
  activeIndex,
  candidates,
  isFile,
  label,
  optionId,
}: MentionOptionsProps & { readonly isFile: boolean }) {
  const options = candidates.flatMap((candidate, index) =>
    (candidate.file !== undefined) === isFile ? [{ ...candidate, index }] : [],
  );
  return (
    options.length > 0 && (
      <Combobox.Group label={label}>
        {options.map(({ file, index, text }) => (
          <Combobox.Option
            key={file?.name ?? text}
            aria-selected={index === activeIndex}
            selected={index === activeIndex}
            id={`${optionId}-${index}`}
            value={text}
          >
            {file === undefined ? (
              text
            ) : (
              <>
                {file.title} <span className="mention-file-name">{file.name}</span>
              </>
            )}
          </Combobox.Option>
        ))}
      </Combobox.Group>
    )
  );
}
