import { Bot, User } from "lucide-react";
import type { CommentMessage } from "#shared/comment-log.ts";

export function CommentAuthorIcon({ by }: { readonly by: CommentMessage["by"] }) {
  const Icon = by === "ai" ? Bot : User;
  return <Icon aria-hidden="true" size={14} />;
}
