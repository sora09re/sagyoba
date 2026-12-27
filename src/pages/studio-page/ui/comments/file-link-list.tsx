import { Combobox, useCombobox } from "@mantine/core";
import { useId, type ReactNode } from "react";
import { t } from "../../../../shared/lib/i18n";
import { MentionOptions } from "./mention-options";
import type { useMentionList } from "./use-mention-list";

type FileLinkListProps = {
  /** 文を書く textarea。 */
  readonly children: ReactNode;
  readonly links: ReturnType<typeof useMentionList>;
};

/** ファイルの文を書く欄の下に、@ で選べるファイルの一覧を出す。 */
export function FileLinkList({
  children,
  links: { activeIndex, candidates, choose },
}: FileLinkListProps) {
  const optionId = useId();
  const combobox = useCombobox({ opened: candidates.length > 0 });
  return (
    <Combobox
      position="bottom-start"
      shadow="md"
      store={combobox}
      width="max-content"
      onOptionSubmit={(text) => {
        const input = combobox.targetRef.current;
        if (input instanceof HTMLTextAreaElement) choose(input, text);
      }}
    >
      <Combobox.Target withKeyboardNavigation={false}>{children}</Combobox.Target>
      <Combobox.Dropdown className="file-link-list">
        <MentionOptions
          activeIndex={activeIndex}
          candidates={candidates}
          label={t("リンクするファイル")}
          optionId={optionId}
        />
      </Combobox.Dropdown>
    </Combobox>
  );
}
