import { Button, Popover, UnstyledButton } from "@mantine/core";
import { Link2 } from "lucide-react";
import { use, useState } from "react";
import { t } from "@/shared/lib/i18n";
import type { FileReference } from "../../model/comments/file-references";
import { FileReferencesContext, type FileReferences } from "./file-references-context";
import { toPlaceLabel } from "./place-label";

/** 開いているファイルを参照している所の一覧を開くボタン。参照がなければ出さない。 */
export function FileReferencesButton() {
  const { onOpen, references } = use(FileReferencesContext);
  return references.length > 0 && <FileReferencesMenu references={references} onOpen={onOpen} />;
}

function FileReferencesMenu({ onOpen, references }: FileReferences) {
  const [isOpen, setIsOpen] = useState(false);
  const label = t("このファイルへの参照（{0}件）", references.length);
  return (
    <Popover
      opened={isOpen}
      position="bottom-end"
      shadow="md"
      trapFocus
      width={320}
      withArrow
      onChange={setIsOpen}
    >
      <Popover.Target>
        <Button
          aria-label={label}
          leftSection={<Link2 size={14} />}
          size="compact-sm"
          title={label}
          variant="default"
          onClick={() => {
            setIsOpen(!isOpen);
          }}
        >
          {references.length}
        </Button>
      </Popover.Target>
      <Popover.Dropdown aria-label={t("このファイルへの参照")}>
        <ul className="notification-list">
          {references.map((reference) => (
            <li key={toKey(reference)}>
              <UnstyledButton
                className="notification"
                onClick={() => {
                  setIsOpen(false);
                  onOpen(reference);
                }}
              >
                <span className="notification-title">
                  <strong title={reference.file.name}>{reference.file.title}</strong>
                  <small>{toPlaceLabel(reference)}</small>
                </span>
                <span className="notification-text">{reference.text}</span>
              </UnstyledButton>
            </li>
          ))}
        </ul>
      </Popover.Dropdown>
    </Popover>
  );
}

function toKey(reference: FileReference): string {
  const place = reference.kind === "comment" ? reference.threadId : reference.lineNumber;
  return `${reference.file.name}/${reference.kind}/${place}`;
}
