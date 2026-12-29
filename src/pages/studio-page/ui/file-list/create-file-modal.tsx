import { t } from "../../../../shared/lib/i18n";
import { Button, Group, Modal, Radio, TextInput } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useRef, useState } from "react";
import { toFileKind } from "../../../../entities/flowchart";
import {
  flowchartCreationOptions,
  pullRequestOptionId,
  resolveFlowchartCreationOption,
  type FlowchartCreationInput,
} from "../../model/flowchart-editor/flowchart-creation-options";
import { readPullRequest } from "../../model/flowchart-editor/pull-request-url";
import { PullRequestField } from "../ai-settings/pull-request-field";
import { useKeyboardHeight } from "../comments/use-keyboard-height";
import { CreationSample } from "./creation-sample";

/** スマホの縦向きと横向き。ダイアログの余白をなくし、画面いっぱいに出す。 */
const smallScreenQuery = "(max-width: 760px), (max-height: 500px)";
const readAtOnce = { getInitialValueInEffect: false };

type CreateFileModalProps = {
  /** つながっていないあいだは、差分を AI に頼めない。 */
  readonly isConnected: boolean;
  readonly onClose: () => void;
  readonly onCreateFile: (input: FlowchartCreationInput) => void;
  readonly opened: boolean;
};

/** 「新規作成」の画面。どんな図になるかを、見本を見ながら選べる。 */
export function CreateFileModal({
  isConnected,
  onClose,
  onCreateFile,
  opened,
}: CreateFileModalProps) {
  const isSmallScreen = useMediaQuery(smallScreenQuery, false, readAtOnce);
  return (
    <Modal
      centered
      className={isSmallScreen ? "create-diagram-small" : undefined}
      closeButtonProps={{ "aria-label": t("閉じる") }}
      fullScreen={isSmallScreen}
      opened={opened}
      size={1040}
      title={t("新規作成")}
      onClose={onClose}
    >
      <CreateFileForm
        isConnected={isConnected}
        isSmallScreen={isSmallScreen}
        onCancel={onClose}
        onCreate={(input) => {
          onCreateFile(input);
          onClose();
        }}
      />
    </Modal>
  );
}

function CreateFileForm({
  isConnected,
  isSmallScreen,
  onCancel,
  onCreate,
}: {
  readonly isConnected: boolean;
  readonly isSmallScreen: boolean;
  readonly onCancel: () => void;
  readonly onCreate: (input: FlowchartCreationInput) => void;
}) {
  const [templateId, setTemplateId] = useState(flowchartCreationOptions[0].id);
  const [editedTitle, setEditedTitle] = useState<string>();
  const option = resolveFlowchartCreationOption(templateId);
  const title = editedTitle ?? option.defaultTitle;
  const [url, setUrl] = useState("");
  const asksUrl = templateId === pullRequestOptionId;
  const pullRequest = asksUrl ? readPullRequest(url) : undefined;
  const isReady = !asksUrl || (isConnected && pullRequest !== undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useKeyboardHeight(formRef);
  const fieldStyle = { flex: isSmallScreen ? "1 1 0" : "1 1 220px" };

  return (
    <form
      ref={formRef}
      className="create-diagram-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (isReady) onCreate({ pullRequest, templateId, title });
      }}
    >
      <Radio.Group aria-label={t("種類")} value={templateId} onChange={setTemplateId}>
        <div className="create-diagram">
          <CreationOptions
            onCreate={(id) => {
              // URL を聞くものは、押しただけでは作れない。
              if (id !== pullRequestOptionId)
                onCreate({ templateId: id, title: editedTitle ?? "" });
            }}
          />
          <div className="create-diagram-preview">
            <OptionSample option={option} />
          </div>
        </div>
      </Radio.Group>
      <Group align="end" gap="xs" mt="md">
        {asksUrl ? (
          <PullRequestField
            isConnected={isConnected}
            style={fieldStyle}
            url={url}
            onChange={setUrl}
          />
        ) : (
          <TextInput
            label={t("タイトル")}
            style={fieldStyle}
            value={title}
            onChange={(event) => {
              setEditedTitle(event.currentTarget.value);
            }}
          />
        )}
        {/* 狭い画面では、タイトルの欄を広く使えるように、右上の「閉じる」だけにする。 */}
        {isSmallScreen ? undefined : (
          <Button variant="default" onClick={onCancel}>
            {t("キャンセル")}
          </Button>
        )}
        <Button disabled={!isReady} type="submit">
          {t("作成")}
        </Button>
      </Group>
    </form>
  );
}

/** 見本の付いた、種類の一覧。ダブルクリックすると、すぐに作る。 */
function CreationOptions({ onCreate }: { readonly onCreate: (id: string) => void }) {
  return (
    <div className="create-diagram-options">
      {flowchartCreationOptions.map((option) => (
        <Radio.Card
          key={option.id}
          aria-label={option.title}
          className="create-diagram-option"
          value={option.id}
          onDoubleClick={() => {
            onCreate(option.id);
          }}
        >
          <OptionSample option={option} />
          <span className="create-diagram-option-title">{option.title}</span>
        </Radio.Card>
      ))}
    </div>
  );
}

function OptionSample({
  option: { sample, sampleKind, template },
}: {
  readonly option: ReturnType<typeof resolveFlowchartCreationOption>;
}) {
  return <CreationSample sample={sample} kind={sampleKind ?? toFileKind(template)} />;
}
