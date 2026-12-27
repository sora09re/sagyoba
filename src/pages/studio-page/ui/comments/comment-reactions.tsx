import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Popover, UnstyledButton } from "@mantine/core";
import { SmilePlus } from "lucide-react";
import { toAuthorName } from "./author-name";
import { useState } from "react";
import type { CommentMessage, CommentReaction } from "#shared/comment-log.ts";

const choices = ["👍", "❤️", "😄", "🎉", "👀", "🙏"];

type CommentReactionsProps = {
  readonly canSend: boolean;
  readonly message: CommentMessage;
  readonly onReact: (emoji: string, isAdded: boolean) => void;
};

/** 付いたリアクションと、付けるボタン。付いたものを押すと、自分の分を付けるか取り消す。 */
export function CommentReactions({ canSend, message, onReact }: CommentReactionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { reactions, text } = message;
  const isMine = (emoji: string) =>
    reactions.some((reaction) => reaction.by === "user" && reaction.emoji === emoji);
  const toggle = (emoji: string) => {
    onReact(emoji, !isMine(emoji));
    setIsOpen(false);
  };

  return (
    <>
      {groupByEmoji(reactions).map(({ emoji, given }) => (
        <UnstyledButton
          key={emoji}
          aria-label={t("{0} {1}件（{2}）", emoji, given.length, toNames(given))}
          aria-pressed={isMine(emoji)}
          className="comment-reaction"
          disabled={!canSend}
          title={toNames(given)}
          onClick={() => {
            toggle(emoji);
          }}
        >
          {emoji} {given.length}
        </UnstyledButton>
      ))}
      <Popover opened={isOpen} position="bottom-start" shadow="md" trapFocus onChange={setIsOpen}>
        <Popover.Target>
          <ActionIcon
            aria-label={t("「{0}」にリアクションを付ける", text)}
            color="gray"
            disabled={!canSend}
            size="sm"
            title={t("リアクションを付ける")}
            variant="subtle"
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            <SmilePlus size={14} />
          </ActionIcon>
        </Popover.Target>
        <Popover.Dropdown className="comment-reaction-choices" p={4}>
          {choices.map((emoji) => (
            <UnstyledButton
              key={emoji}
              aria-label={emoji}
              aria-pressed={isMine(emoji)}
              className="comment-reaction-choice"
              onClick={() => {
                toggle(emoji);
              }}
            >
              {emoji}
            </UnstyledButton>
          ))}
        </Popover.Dropdown>
      </Popover>
    </>
  );
}

function groupByEmoji(reactions: readonly CommentReaction[]) {
  return [...new Set(reactions.map(({ emoji }) => emoji))].map((emoji) => ({
    emoji,
    given: reactions.filter((reaction) => reaction.emoji === emoji),
  }));
}

function toNames(reactions: readonly CommentReaction[]): string {
  return reactions.map((reaction) => toAuthorName(reaction)).join(t("、"));
}
