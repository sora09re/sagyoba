import { Button, Text } from "@mantine/core";
import { useState } from "react";
import type { AppUpdate } from "#shared/app-update.ts";
import { t } from "../../../shared/lib/i18n";
import { DismissibleNotice } from "./dismissible-notice";

export type AppUpdateProps = {
  readonly onUpdate: () => void;
  readonly update: AppUpdate | undefined;
};

/** 新しい版の知らせ。閉じても、設定から更新できる。様子が変わったら、もう一度出す。 */
export function AppUpdateNotice({ onUpdate, update }: AppUpdateProps) {
  const [closed, setClosed] = useState<string>();
  if (update === undefined) return false;
  const key = `${update.version} ${update.state}`;
  return (
    closed !== key && (
      <DismissibleNotice
        onDismiss={() => {
          setClosed(key);
        }}
      >
        <span>{toMessage(update)}</span>
        <UpdateButton update={update} onUpdate={onUpdate} />
      </DismissibleNotice>
    )
  );
}

/** 設定の中の、新しい版への更新。新しい版がなければ、何も出さない。 */
export function AppUpdateSetting({ onUpdate, update }: AppUpdateProps) {
  return (
    update !== undefined && (
      <section aria-label={t("更新")} className="setting">
        <span className="setting-label">{t("更新")}</span>
        <Text size="xs">{toMessage(update)}</Text>
        <UpdateButton update={update} onUpdate={onUpdate} />
      </section>
    )
  );
}

function UpdateButton({
  onUpdate,
  update: { state },
}: AppUpdateProps & { readonly update: AppUpdate }) {
  return (
    (state === "available" || state === "failed") && (
      <Button size="xs" variant="default" onClick={onUpdate}>
        {state === "failed" ? t("もう一度更新する") : t("更新する")}
      </Button>
    )
  );
}

function toMessage({ state, version }: AppUpdate): string {
  const messages = {
    available: t("新しい版 {0} があります", version),
    failed: t("{0} に更新できませんでした。理由はターミナルに出ています", version),
    installing: t("{0} を入れています…", version),
    waiting: t("AI の作業が終わったら、{0} に更新します", version),
  } as const;
  return messages[state];
}
