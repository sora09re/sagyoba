import { ActionIcon, Tooltip } from "@mantine/core";
import { FileCode } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import type { StudioPane } from "../../model/studio-tools/use-studio-pane";

/** 元のファイルの中身と、ふつうの表示を切り替える。ファイルのないものには出さない。 */
export function SourceButton({ pane: { filesState, selected } }: { readonly pane: StudioPane }) {
  const { isSourceShown, toggleSource } = selected;
  const label = isSourceShown ? t("ふつうの表示に戻す") : t("元のファイルを見る");
  return (
    filesState.fileSync.source !== undefined && (
      <Tooltip label={label}>
        <ActionIcon
          aria-label={label}
          color={isSourceShown ? undefined : "gray"}
          size="md"
          variant={isSourceShown ? "light" : "subtle"}
          onClick={toggleSource}
        >
          <FileCode size={16} />
        </ActionIcon>
      </Tooltip>
    )
  );
}
