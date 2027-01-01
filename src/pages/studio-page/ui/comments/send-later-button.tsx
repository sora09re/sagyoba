import { ActionIcon, Button, Popover, Text, TextInput } from "@mantine/core";
import { Clock } from "lucide-react";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";

type SendLaterButtonProps = {
  readonly disabled: boolean;
  readonly onChoose: (sendAt: Date) => void;
};

const toAfterMinutes = (minutes: number) => () => new Date(Date.now() + minutes * 60_000);

const choices: readonly { readonly label: string; readonly toTime: () => Date }[] = [
  { label: t("30分後"), toTime: toAfterMinutes(30) },
  { label: t("1時間後"), toTime: toAfterMinutes(60) },
  { label: t("3時間後"), toTime: toAfterMinutes(180) },
  {
    label: t("明日の 9:00"),
    toTime: () => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9);
    },
  },
];

/** 書いた文を、選んだ時刻に送る。 */
export function SendLaterButton({ disabled, onChoose }: SendLaterButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const choose = (sendAt: Date) => {
    setIsOpen(false);
    onChoose(sendAt);
  };
  return (
    <Popover
      opened={isOpen}
      position="top-end"
      shadow="md"
      trapFocus
      width={260}
      withArrow
      onChange={setIsOpen}
    >
      <Popover.Target>
        <ActionIcon
          aria-label={t("後で送る")}
          disabled={disabled}
          color="gray"
          size={32}
          title={t("後で送る")}
          variant="subtle"
          onClick={() => {
            setIsOpen(!isOpen);
          }}
        >
          <Clock size={16} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown aria-label={t("後で送る")}>
        <div className="send-later">
          {choices.map(({ label, toTime }) => (
            <Button
              key={label}
              size="xs"
              variant="default"
              onClick={() => {
                choose(toTime());
              }}
            >
              {label}
            </Button>
          ))}
          <TextInput
            label={t("日時を選ぶ")}
            size="xs"
            type="datetime-local"
            value={typed}
            onChange={({ currentTarget: { value } }) => {
              setTyped(value);
            }}
          />
          <Button
            disabled={typed === ""}
            size="xs"
            onClick={() => {
              choose(new Date(typed));
            }}
          >
            {t("この日時に送る")}
          </Button>
          <Text c="dimmed" size="xs">
            {t(
              "その時刻に接続している AI が返信します。Sagyoba を閉じていた場合は、次に開いたときに送信します。",
            )}
          </Text>
        </div>
      </Popover.Dropdown>
    </Popover>
  );
}
