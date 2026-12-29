import { ActionIcon, Tooltip } from "@mantine/core";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import type { FileTrailSteps } from "../../model/workspace/use-file-trail";

/** 前に開いていたファイルへ戻るボタンと、戻る前のファイルへ進むボタン。 */
export function FileTrailButtons({ back, forward }: FileTrailSteps) {
  return (
    <>
      <Tooltip
        disabled={back === undefined}
        label={t("「{0}」に戻る（Option/Alt+←）", back?.title ?? "")}
      >
        <ActionIcon
          aria-label={t("前のファイルに戻る")}
          disabled={back === undefined}
          color="gray"
          size="md"
          variant="subtle"
          onClick={back?.open}
        >
          <ArrowLeft size={16} />
        </ActionIcon>
      </Tooltip>
      <Tooltip
        disabled={forward === undefined}
        label={t("「{0}」に進む（Option/Alt+→）", forward?.title ?? "")}
      >
        <ActionIcon
          aria-label={t("次のファイルに進む")}
          disabled={forward === undefined}
          color="gray"
          size="md"
          variant="subtle"
          onClick={forward?.open}
        >
          <ArrowRight size={16} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}
