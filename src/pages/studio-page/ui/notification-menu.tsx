import {
  ActionIcon,
  Button,
  Indicator,
  Popover,
  Switch,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { Bell } from "lucide-react";
import { useState } from "react";
import { t } from "../../../shared/lib/i18n";
import { setDesktop, setSound, useReplyAlerts } from "../model/comments/reply-alerts";
import type { ScheduleRun } from "#shared/schedules.ts";
import type { UnreadMessage } from "../model/comments/unread-messages";
import { toUpdatedAtLabel } from "../model/workspace/updated-at-label";
import { toResultText } from "../model/schedules/ended-runs";
import { toAuthorName } from "./comments/author-name";
import { toOutcomeLabel } from "./schedules/schedule-labels";

type TitledUnreadMessage = UnreadMessage & { readonly title: string };

type ThreadPlace = Pick<UnreadMessage, "fileName" | "threadId">;

export type NotificationMenuProps = {
  /** AI に渡す前に、人が確かめるのを待っている会話。 */
  readonly held: readonly (ThreadPlace & { readonly title: string })[];
  readonly messages: readonly TitledUnreadMessage[];
  readonly onOpen: (place: ThreadPlace) => void;
  readonly onOpenRuns: () => void;
  readonly onReadAll: () => void;
  /** 決まった時刻に動いて終わり、まだ結果を見ていないもの。 */
  readonly runs: readonly ScheduleRun[];
};

/** AI から届いた、まだ見ていない返事。押すと、そのページの会話を開く。 */
export function NotificationMenu({
  held,
  messages,
  onOpen,
  onOpenRuns,
  onReadAll,
  runs,
}: NotificationMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const count = held.length + messages.length + runs.length;
  const label = toLabel(held.length, messages.length + runs.length);
  const openThread = (place: ThreadPlace) => {
    setIsOpen(false);
    onOpen(place);
  };
  return (
    <Popover
      opened={isOpen}
      position="bottom-start"
      shadow="md"
      trapFocus
      width={320}
      withArrow
      onChange={setIsOpen}
    >
      <Popover.Target>
        <Indicator
          color={held.length > 0 ? "orange" : undefined}
          disabled={count === 0}
          label={count > 99 ? "99+" : count}
          offset={5}
          size={15}
        >
          <ActionIcon
            aria-label={label}
            color="gray"
            size="md"
            title={label}
            variant="subtle"
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            <Bell size={18} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown aria-label={t("通知")}>
        <div className="notifications">
          {held.length > 0 && <HeldThreads held={held} onOpen={openThread} />}
          {runs.length > 0 && (
            <EndedRuns
              runs={runs}
              onOpen={() => {
                setIsOpen(false);
                onOpenRuns();
              }}
            />
          )}
          <UnreadMessages messages={messages} onOpen={openThread} onReadAll={onReadAll} />
          <AlertSettings />
        </div>
      </Popover.Dropdown>
    </Popover>
  );
}

/** まだ見ていない返事の一覧。 */
function UnreadMessages({
  messages,
  onOpen,
  onReadAll,
}: Pick<NotificationMenuProps, "messages" | "onOpen" | "onReadAll">) {
  if (messages.length === 0) {
    return (
      <Text c="dimmed" size="sm">
        {t("未読の返信はありません。")}
      </Text>
    );
  }
  return (
    <>
      <ul className="notification-list">
        {messages.map((message) => (
          <li key={message.key}>
            <NotificationItem
              message={message}
              onOpen={() => {
                onOpen(message);
              }}
            />
          </li>
        ))}
      </ul>
      <Button size="compact-sm" variant="default" onClick={onReadAll}>
        {t("すべて既読にする")}
      </Button>
    </>
  );
}

function toLabel(heldCount: number, unreadCount: number): string {
  if (heldCount > 0) return t("通知（確認待ち{0}件、未読{1}件）", heldCount, unreadCount);
  return unreadCount === 0 ? t("通知") : t("通知（未読{0}件）", unreadCount);
}

/** 書いた記録がなく、AI に渡していないコメント。押すと、確かめる会話を開く。 */
function HeldThreads({ held, onOpen }: Pick<NotificationMenuProps, "held" | "onOpen">) {
  return (
    <ul className="notification-list">
      {held.map((place) => (
        <li key={`${place.fileName}/${place.threadId}`}>
          <UnstyledButton
            className="notification"
            onClick={() => {
              onOpen(place);
            }}
          >
            <span className="notification-title">
              <strong>{place.title}</strong>
            </span>
            <span className="notification-text">
              {t("AI に渡す前に、確かめてほしいコメントがあります。")}
            </span>
          </UnstyledButton>
        </li>
      ))}
    </ul>
  );
}

/** 終わった予定。押すと、結果の一覧を開く。 */
function EndedRuns({
  onOpen,
  runs,
}: Pick<NotificationMenuProps, "runs"> & { readonly onOpen: () => void }) {
  return (
    <ul className="notification-list">
      {runs.map((run) => (
        <li key={run.id}>
          <UnstyledButton className="notification" onClick={onOpen}>
            <span className="notification-title">
              <strong>{run.title}</strong>
              <time dateTime={run.startedAt}>{toUpdatedAtLabel(run.startedAt)}</time>
            </span>
            <span className="notification-text">
              {toOutcomeLabel(run)}: {toResultText(run.outcome)}
            </span>
          </UnstyledButton>
        </li>
      ))}
    </ul>
  );
}

function NotificationItem({
  message: { message, time, title },
  onOpen,
}: {
  readonly message: TitledUnreadMessage;
  readonly onOpen: () => void;
}) {
  return (
    <UnstyledButton className="notification" onClick={onOpen}>
      <span className="notification-title">
        <strong>{title}</strong>
        {time !== undefined && <time dateTime={time}>{toUpdatedAtLabel(time)}</time>}
      </span>
      <span className="notification-text">
        {toAuthorName(message)}: {message.text}
      </span>
    </UnstyledButton>
  );
}

function AlertSettings() {
  const { hasSound, isOnDesktop } = useReplyAlerts();
  const [isRefused, setIsRefused] = useState(false);
  return (
    <div className="notification-settings">
      <Switch
        checked={hasSound}
        label={t("返信や予定の結果が届いたら音を鳴らす")}
        size="xs"
        onChange={({ currentTarget: { checked } }) => {
          setSound(checked);
        }}
      />
      <Switch
        checked={isOnDesktop}
        error={isRefused && t("ブラウザの設定で、このページの通知を許可してください。")}
        label={t("ほかの画面を見ているときにデスクトップ通知を出す")}
        size="xs"
        onChange={({ currentTarget: { checked } }) => {
          void setDesktop(checked).then((isDone) => {
            setIsRefused(!isDone);
          });
        }}
      />
    </div>
  );
}
