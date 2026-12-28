import { createStoredSet } from "../../../../shared/lib/storage";

/** 選んだ知らせ方。音は、止めたことを残す。はじめから鳴るようにするため。 */
const choices = createStoredSet("sagyoba.reply-alerts", 10);
const muted = "muted";
const desktop = "desktop";

export type ReplyAlerts = { readonly hasSound: boolean; readonly isOnDesktop: boolean };

export function useReplyAlerts(): ReplyAlerts {
  return toAlerts(choices.use());
}

export function setSound(isOn: boolean): void {
  change(muted, !isOn);
}

/** パソコンの通知を使い始める。ブラウザの許可がもらえなければ false。 */
export async function setDesktop(isOn: boolean): Promise<boolean> {
  if (!isOn) {
    change(desktop, false);
    return true;
  }
  if (!("Notification" in window)) return false;
  const isAllowed = (await Notification.requestPermission()) === "granted";
  change(desktop, isAllowed);
  return isAllowed;
}

/** 音か、パソコンの通知で知らせる。 */
export function alertReply(input: {
  readonly body: string;
  readonly onOpen: () => void;
  readonly tag: string;
  readonly title: string;
}): void {
  const { hasSound, isOnDesktop } = toAlerts(choices.read());
  if (hasSound) void playChime();
  // 画面を見ているときは、ベルの数で分かる。
  if (isOnDesktop && !document.hasFocus()) showOnDesktop(input);
}

function change(choice: string, isAdded: boolean): void {
  const others = [...choices.read()].filter((value) => value !== choice);
  choices.write(new Set(isAdded ? [...others, choice] : others));
}

function toAlerts(chosen: ReadonlySet<string>): ReplyAlerts {
  return { hasSound: !chosen.has(muted), isOnDesktop: chosen.has(desktop) };
}

function showOnDesktop({ body, onOpen, tag, title }: Parameters<typeof alertReply>[0]): void {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    // 同じ tag の通知は1つにまとまるので、いくつものタブで開いていても重ならない。
    const notification = new Notification(title, { body, tag });
    notification.addEventListener("click", () => {
      window.focus();
      notification.close();
      onOpen();
    });
  } catch {
    // スマホのブラウザには、ページから通知を出せないものがある。
  }
}

/** 短い2つの音。音のファイルは持たず、その場で作る。 */
async function playChime(): Promise<void> {
  // ページを一度も押していないと、ブラウザが音を止める。後からまとめて鳴らないよう、作らない。
  if (!navigator.userActivation.hasBeenActive) return;
  const context = new AudioContext();
  try {
    await Promise.all([playNote(context, 660, 0), playNote(context, 880, 0.12)]);
  } finally {
    await context.close();
  }
}

async function playNote(context: AudioContext, frequency: number, delay: number): Promise<void> {
  const start = context.currentTime + delay;
  const oscillator = new OscillatorNode(context, { frequency });
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
  oscillator.connect(gain).connect(context.destination);
  const ended = new Promise((resolve) => {
    oscillator.addEventListener("ended", resolve, { once: true });
  });
  oscillator.start(start);
  oscillator.stop(start + 0.3);
  await ended;
}
