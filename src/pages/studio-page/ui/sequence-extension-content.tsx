import { t } from "../../../shared/lib/i18n";
import { MultiSelect, Select, Stack } from "@mantine/core";
import type { ReactNode } from "react";
import type {
  SequenceExtension,
  SequenceExtensionInput,
  SequenceExtensionKind,
} from "../../../entities/flowchart";
import { CommitTextarea } from "./common/commit-textarea";
import { notePlacementOptions, toSequenceNotePlacement } from "./sequence-extension-options";

type SequenceExtensionContentProps = {
  readonly extension: SequenceExtension;
  /** 枠のすぐ下に入っているメッセージ。 */
  readonly memberMessageIds: readonly string[];
  readonly messageOptions: readonly { readonly label: string; readonly value: string }[];
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
};

export function SequenceExtensionContent({
  extension,
  memberMessageIds,
  messageOptions,
  onChangeSequenceExtension,
}: SequenceExtensionContentProps) {
  return extension.kind === "note" ? (
    <SequenceNotePlacementField
      extension={extension}
      onChangeSequenceExtension={onChangeSequenceExtension}
    />
  ) : (
    <Stack gap="xs">
      <MultiSelect
        data={messageOptions}
        label={t("枠に含めるメッセージ")}
        placeholder={t("枠に含めるメッセージを選択")}
        searchable
        value={[...memberMessageIds]}
        onChange={(coveredMessageIds) => {
          onChangeSequenceExtension(extension.id, { ...extension, coveredMessageIds });
        }}
      />
      <SequenceExtensionBranchLabelField
        extension={extension}
        onChangeSequenceExtension={onChangeSequenceExtension}
      />
    </Stack>
  );
}

function SequenceExtensionBranchLabelField({
  extension,
  onChangeSequenceExtension,
}: {
  readonly extension: SequenceExtension;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
}): ReactNode {
  const label = getBranchLabelInputLabel(extension.kind);

  if (label === undefined) {
    return undefined;
  }

  return (
    <CommitTextarea
      label={label}
      syncKey={`${extension.id}-secondary-label`}
      value={extension.branches?.[0]?.label ?? ""}
      onCommit={(secondaryLabel) => {
        onChangeSequenceExtension(extension.id, {
          ...extension,
          secondaryLabel: secondaryLabel.trim() === "" ? undefined : secondaryLabel,
        });
      }}
    />
  );
}

function getBranchLabelInputLabel(kind: SequenceExtensionKind): string | undefined {
  if (kind === "alt") {
    return t("else の条件");
  }

  if (kind === "parallel") {
    return t("並行ブランチ名");
  }

  if (kind === "critical") {
    return t("選択肢の名前");
  }

  return undefined;
}

function SequenceNotePlacementField({
  extension,
  onChangeSequenceExtension,
}: {
  readonly extension: SequenceExtension;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
}) {
  return (
    <Select
      allowDeselect={false}
      data={notePlacementOptions}
      label={t("ノートの位置")}
      value={extension.notePlacement ?? "over"}
      onChange={(value) => {
        const notePlacement = toSequenceNotePlacement(value);

        if (notePlacement !== undefined) {
          onChangeSequenceExtension(extension.id, { ...extension, notePlacement });
        }
      }}
    />
  );
}
