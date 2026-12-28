import { t } from "../../../shared/lib/i18n";
import { MultiSelect, Select, Stack } from "@mantine/core";
import type { ReactNode } from "react";
import { isSequenceFragment } from "../model/sequence-extension";
import type {
  SequenceExtension,
  SequenceFragment,
  SequenceFragmentKind,
  SequenceNote,
} from "../model/sequence-diagram-types";
import type { SequenceExtensionInput } from "../model/sequence-diagram-extension";
import { CommitTextInput } from "../../../shared/ui/inputs";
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
      note={extension}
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
      {isSequenceFragment(extension) && (
        <SequenceFragmentBranchLabelField
          fragment={extension}
          onChangeSequenceExtension={onChangeSequenceExtension}
        />
      )}
    </Stack>
  );
}

function SequenceFragmentBranchLabelField({
  fragment,
  onChangeSequenceExtension,
}: {
  readonly fragment: SequenceFragment;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
}): ReactNode {
  const label = getBranchLabelInputLabel(fragment.kind);

  if (label === undefined) {
    return undefined;
  }

  return (
    <CommitTextInput
      label={label}
      syncKey={`${fragment.id}-secondary-label`}
      value={fragment.branches?.[0]?.label ?? ""}
      onCommit={(secondaryLabel) => {
        onChangeSequenceExtension(fragment.id, {
          ...fragment,
          secondaryLabel: secondaryLabel.trim() === "" ? undefined : secondaryLabel,
        });
      }}
    />
  );
}

function getBranchLabelInputLabel(kind: SequenceFragmentKind): string | undefined {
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
  note,
  onChangeSequenceExtension,
}: {
  readonly note: SequenceNote;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
}) {
  return (
    <Select
      allowDeselect={false}
      data={notePlacementOptions}
      label={t("ノートの位置")}
      value={note.notePlacement ?? "over"}
      onChange={(value) => {
        const notePlacement = toSequenceNotePlacement(value);

        if (notePlacement !== undefined) {
          onChangeSequenceExtension(note.id, { ...note, notePlacement });
        }
      }}
    />
  );
}
