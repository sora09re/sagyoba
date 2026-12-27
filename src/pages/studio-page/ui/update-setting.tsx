import { Button, Text } from "@mantine/core";
import type { AppInfo, UpdateRequest } from "#shared/app-updates.ts";
import { t } from "../../../shared/lib/i18n";
import { useUpdateState, type UpdateState } from "../model/file-sync/update-status";
import { ConfirmButton } from "./confirm-button";

export type UpdateSettingProps = {
  readonly app: AppInfo;
  readonly onUpdate: (request: UpdateRequest) => void;
};

const messages: Readonly<Partial<Record<UpdateState["kind"], string>>> = {
  "check-failed": t(
    "確認できませんでした。インターネットの接続を確かめて、もう一度試してください。",
  ),
  "install-failed": t("更新できませんでした。詳しい理由は、起動したターミナルに出ています。"),
  installing: t("更新しています。終わると、この画面を読み直します。"),
  latest: t("最新の版です"),
};

/** 今の版と、新しい版の確認と更新。押したときだけ npm に問い合わせる。 */
export function UpdateSetting({ app, onUpdate }: UpdateSettingProps) {
  const state = useUpdateState();
  return (
    <section className="setting" aria-label={t("バージョン")}>
      <span className="setting-label">{t("バージョン")}</span>
      <Text size="xs">{app.version}</Text>
      {state?.kind === "available" ? (
        <NewVersion canInstall={app.canInstall} version={state.version} onUpdate={onUpdate} />
      ) : (
        <CheckResult kind={state?.kind} onUpdate={onUpdate} />
      )}
    </section>
  );
}

function CheckResult({
  kind,
  onUpdate,
}: Pick<UpdateSettingProps, "onUpdate"> & { readonly kind: UpdateState["kind"] | undefined }) {
  const message = kind && messages[kind];
  return (
    <>
      {message !== undefined && <Text size="xs">{message}</Text>}
      {kind !== "installing" && (
        <Button
          loading={kind === "checking"}
          size="compact-xs"
          variant="default"
          onClick={() => {
            onUpdate({ action: "check" });
          }}
        >
          {t("新しい版を確認")}
        </Button>
      )}
    </>
  );
}

function NewVersion({
  canInstall,
  onUpdate,
  version,
}: AppInfo & Pick<UpdateSettingProps, "onUpdate">) {
  if (!canInstall)
    return (
      <Text size="xs">
        {t(
          "新しい版 {0} があります。画面から更新できるのは、npx sagyoba で起動したときだけです。",
          version,
        )}
      </Text>
    );
  return (
    <>
      <Text size="xs">{t("新しい版 {0} があります", version)}</Text>
      <ConfirmButton
        accessibleLabel={t("更新")}
        label={t("更新")}
        question={t(
          "Sagyoba を起動し直します。画面から呼んだ AI は止まり、書きかけのコメントは消えます。更新しますか？",
        )}
        onConfirm={() => {
          onUpdate({ action: "install" });
        }}
      />
    </>
  );
}
