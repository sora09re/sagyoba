import { Button, CopyButton, Text } from "@mantine/core";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import type { AiCalls, AiFolderChange, AiRequest } from "#shared/sync-protocol.ts";
import type { FolderPath } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { CallAiForm } from "./call-ai-form";

type CallAiProps = {
  readonly calls: AiCalls;
  readonly onChangeFolder: (change: AiFolderChange) => void;
  readonly onCall: (request: AiRequest) => void;
};

/** この PC の AI を、画面から起動する。フォルダごとに、はじめに1回許可してもらう。 */
export function CallAi({ calls, onChangeFolder, onCall }: CallAiProps) {
  const { allowedFolders, folder, kinds, limit, models, names } = calls;
  const isFull = names.length >= limit;
  // 呼んだ AI が一覧に出るまで、続けて押せないようにする。
  const [countWhenCalled, setCountWhenCalled] = useState<number>();
  return (
    <div className="ai-status-call">
      <Text component="h3" fw={600} size="sm">
        {t("新しい AI を呼ぶ")}
      </Text>
      <Text size="sm">
        {t("すぐに返信がほしいときに使います。呼んだ AI は、コメントを待って返信します。")}
      </Text>
      <div className="ai-status-folder">
        <Text size="xs">{t("AI が作業するフォルダ（メニューの設定で変更できます）")}</Text>
        <p className="ai-status-message">{folder}</p>
      </div>
      {isFull && (
        <Text size="sm">
          {t(
            "同時に呼べる AI の数の上限（{0}）に達しています。AI を止めるか、メニューの設定で上限を増やすと呼べます。",
            limit,
          )}
        </Text>
      )}
      {allowedFolders.includes(folder) ? (
        kinds.map((kind) => (
          <CallAiForm
            key={kind}
            isCalling={!isFull && countWhenCalled === names.length}
            isFull={isFull}
            kind={kind}
            models={models[kind]}
            onCall={(settings) => {
              setCountWhenCalled(names.length);
              onCall({ kind, settings });
            }}
          />
        ))
      ) : (
        // フォルダが変わったら、確かめるところからやり直す。
        <AllowFolder key={folder} folder={folder} onChangeFolder={onChangeFolder} />
      )}
    </div>
  );
}

/** 強い権限を渡すので、説明を読んでから、もう一度押してもらう。 */
export function AllowFolder({
  folder,
  onChangeFolder,
}: Pick<CallAiProps, "onChangeFolder"> & { readonly folder: FolderPath }) {
  const [isAsking, setIsAsking] = useState(false);
  if (!isAsking) {
    return (
      <Button
        size="compact-sm"
        onClick={() => {
          setIsAsking(true);
        }}
      >
        {t("このフォルダで許可する")}
      </Button>
    );
  }
  return (
    <>
      <Text role="alert" size="sm">
        {t(
          "呼んだ AI は、確認なしでファイルを変更し、コマンドを実行できるようになります。許可しますか？",
        )}
      </Text>
      <div className="ai-status-kinds">
        <Button
          size="compact-sm"
          onClick={() => {
            onChangeFolder({ action: "allow", folder });
          }}
        >
          {t("許可する")}
        </Button>
        <Button
          size="compact-sm"
          variant="default"
          onClick={() => {
            setIsAsking(false);
          }}
        >
          {t("やめる")}
        </Button>
      </div>
    </>
  );
}

/** もう開いている AI に文を貼って、コメントを待ってもらう。 */
export function ConnectOpenAi({ directory }: { readonly directory: string }) {
  const message = t(
    "{0}/.sagyoba/README.md を読んで、コメントに返事をしてください。返事をしたら、次のコメントを待ってください。",
    directory,
  );
  return (
    <div className="ai-status-call">
      <Text component="h3" fw={600} size="sm">
        {t("開いている AI を接続")}
      </Text>
      <Text size="sm">
        {t(
          "これまでの話を知っている AI と続けたいときに使います。ターミナルなどで開いている AI に、次の文を貼り付けてください。",
        )}
      </Text>
      <CopiedText label={t("コピー")} text={message} />
    </div>
  );
}

function CopiedText({ label, text }: { readonly label: string; readonly text: string }) {
  return (
    <>
      <p className="ai-status-message">{text}</p>
      <CopyButton value={text}>
        {({ copied, copy }) => (
          <Button
            leftSection={copied ? <Check size={14} /> : <Copy size={14} />}
            size="compact-sm"
            variant="default"
            onClick={copy}
          >
            {copied ? t("コピーしました。") : label}
          </Button>
        )}
      </CopyButton>
    </>
  );
}
