import { UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

/** スマホの画面の下の帯に並べる、絵と名前のボタン。 */
export function PhoneBarButton({
  disabled,
  icon,
  isDanger = false,
  label,
  onClick,
}: {
  readonly disabled?: boolean;
  readonly icon: ReactNode;
  readonly isDanger?: boolean;
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <UnstyledButton
      className="phone-bar-action"
      data-danger={isDanger}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
      {label}
    </UnstyledButton>
  );
}
