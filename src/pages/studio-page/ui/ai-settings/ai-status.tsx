import { Button, Popover, Text, UnstyledButton } from "@mantine/core";
import { useRef } from "react";
import type { AiCalls, AiFolderChange, AiPresence, AiRequest } from "#shared/sync-protocol.ts";
import type { AiName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { toAiLabel, toAiState } from "./ai-presence-label";
import { CallAi, ConnectOpenAi } from "./call-ai";
import { AiActivityNote } from "../../../../shared/ui/controls";
import { ConfirmButton } from "../confirm-button";

export type AiStatusProps = {
  readonly calls: AiCalls;
  /** 同期するフォルダ。 */
  readonly directory: string;
  readonly onChangeFolder: (change: AiFolderChange) => void;
  readonly onCall: (request: AiRequest) => void;
  readonly onDismiss: (name: AiName) => void;
  readonly presence: readonly AiPresence[];
};

/** つながっている AI の様子。押すと、AI を呼ぶ・つなぐ方法をいつも出す。 */
export function AiStatus(props: AiStatusProps) {
  const { presence } = props;
  return (
    <Popover position="bottom-start" shadow="md" trapFocus width={320} withArrow>
      <Popover.Target>
        <UnstyledButton className="ai-status" data-state={toAiState(presence)}>
          <span aria-hidden="true" className="ai-status-dot" />
          <span className="ai-status-label">{toAiLabel(presence)}</span>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown aria-label={t("AI との接続")} className="ai-status-panel">
        <AiConnection {...props} />
      </Popover.Dropdown>
    </Popover>
  );
}

/** コメントを書いたら AI が読むかと、AI を呼ぶ・つなぐ方法。 */
export function AiConnection({
  calls,
  directory,
  onChangeFolder,
  onCall,
  onDismiss,
  presence,
}: AiStatusProps) {
  const waiting = presence.filter(({ state }) => state === "waiting");
  const working = presence.filter(({ state }) => state === "working");
  const panelRef = useRef<HTMLDivElement>(null);
  const dismiss = (name: AiName) => {
    // 押した「止める」は消える。Escape で閉じられるよう、フォーカスを中に残す。
    panelRef.current?.focus();
    onDismiss(name);
  };
  return (
    <div ref={panelRef} className="ai-connection" tabIndex={-1}>
      {presence.length > 0 ? (
        <ConnectedAis calls={calls} waiting={waiting} working={working} onDismiss={dismiss} />
      ) : (
        <Text mb={12} size="sm">
          {t("接続中の AI はありません。AI を接続すると、コメントに返信が届きます。")}
        </Text>
      )}
      {calls.kinds.length > 0 && (
        <CallAi calls={calls} onChangeFolder={onChangeFolder} onCall={onCall} />
      )}
      <ConnectOpenAi directory={directory} />
    </div>
  );
}

/** 同じ種類の AI を見分けられるよう、呼んだときに選んだ設定を出す。 */
function SettingsNote({
  calls,
  name,
}: Pick<AiStatusProps, "calls"> & { readonly name: AiName | undefined }) {
  const settings = calls.settings.find((ai) => ai.name === name)?.settings;
  const text = [settings?.model, settings?.effort].filter((part) => part !== undefined).join("・");
  return text !== "" && <span className="ai-status-settings">{text}</span>;
}

type ConnectedAisProps = Pick<AiStatusProps, "calls" | "onDismiss"> & {
  readonly waiting: readonly AiPresence[];
  readonly working: readonly AiPresence[];
};

/** つながっている AI の一覧。画面から呼んだ AI は、ここで止められる。 */
function ConnectedAis({ calls, onDismiss, waiting, working }: ConnectedAisProps) {
  const idleNames = waiting.flatMap(({ name }) =>
    name !== undefined && calls.names.includes(name) ? [name] : [],
  );
  return (
    <>
      <Text mb={8} size="sm">
        {waiting.length > 0
          ? t("コメントを書くと、待っている AI がすぐに読みます。")
          : t("すべての AI が対応中です。コメントは、手が空いた AI が読みます。")}
      </Text>
      <ul className="ai-status-list">
        {[...waiting, ...working].map(({ activity, name, state }) => (
          <li key={`${name ?? ""} ${state}`}>
            <span>
              {toAiLabel([{ name, state }])}
              <SettingsNote calls={calls} name={name} />
              {activity !== undefined && <AiActivityNote activity={activity} />}
            </span>
            {name !== undefined && calls.names.includes(name) && (
              <ConfirmButton
                accessibleLabel={t("{0} を止める", name)}
                label={t("止める")}
                question={state === "working" ? t("実行中の作業を中止しますか？") : undefined}
                onConfirm={() => {
                  onDismiss(name);
                }}
              />
            )}
          </li>
        ))}
      </ul>
      {idleNames.length > 1 && (
        <Button
          className="ai-status-stop-idle"
          size="compact-sm"
          variant="default"
          onClick={() => {
            for (const name of idleNames) onDismiss(name);
          }}
        >
          {t("{0} をまとめて止める", idleNames.join(t("、")))}
        </Button>
      )}
    </>
  );
}
