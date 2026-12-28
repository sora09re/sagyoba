import type { ReactNode } from "react";
import "./app-character.css";

/** 目の様子。`awake` はときどきまばたきし、`asleep` は目を閉じ、`searching` は左右を見る。 */
type Mood = "asleep" | "awake" | "searching";

/** アプリのアイコンのキャラクター。形は public/favicon.svg とそろえる。飾りなので、読み上げない。 */
export function AppCharacter({
  mood = "awake",
  size,
}: {
  readonly mood?: Mood;
  readonly size: number;
}) {
  return (
    <svg
      aria-hidden="true"
      className="app-character"
      data-mood={mood}
      height={size}
      viewBox="0 0 64 64"
      width={size}
    >
      <rect fill="#12a87b" height="37" rx="11" width="54" x="5" y="8" />
      <path d="m17 42-4.5 15M47 42l4.5 15" stroke="#12a87b" strokeLinecap="round" strokeWidth="7" />
      <path
        className="app-character-eyes"
        d={mood === "asleep" ? "M21 26q4 4 8 0M35 26q4 4 8 0" : "M25 23v7M39 23v7"}
        fill="none"
        stroke="#fff"
        strokeLinecap="round"
        strokeWidth={mood === "asleep" ? 3.5 : 5}
      />
    </svg>
  );
}

/** 何もない所に出す、キャラクターと短い文。 */
export function EmptyMessage({
  children,
  mood,
  size = 72,
}: {
  readonly children: ReactNode;
  readonly mood?: Mood;
  readonly size?: number;
}) {
  return (
    <div className="empty-message">
      <AppCharacter mood={mood} size={size} />
      <p>{children}</p>
    </div>
  );
}
