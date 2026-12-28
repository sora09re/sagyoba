import { useWindowEvent } from "@mantine/hooks";
import { useEffect, useState } from "react";
import type { StudioFileSummary } from "../../../features/studio-file";
import { addToTrail, emptyFileTrail, findInTrail, type FileTrail } from "./file-trail";
import { isEditableTarget } from "./flowchart-editor/keyboard-target";

const storageKey = "sagyoba.file-trail";
const captureOptions = { capture: true };

type FileTrailStep = { readonly open: () => void; readonly title: string };
export type FileTrailSteps = {
  /** 前に開いていたファイル。なければ undefined。 */
  readonly back: FileTrailStep | undefined;
  /** 戻る前に開いていたファイル。なければ undefined。 */
  readonly forward: FileTrailStep | undefined;
};

/** 左で開いたファイルを覚えておき、ボタンか Alt（Option）+ 左右のキーで行き来する。 */
export function useFileTrail({
  files,
  onOpen,
  openedId,
}: {
  readonly files: readonly StudioFileSummary[];
  readonly onOpen: (id: string) => void;
  readonly openedId: string | undefined;
}): FileTrailSteps {
  const [{ seenId, trail }, setState] = useState(() => ({
    seenId: undefined as string | undefined,
    trail: readTrail(),
  }));
  // 一覧、リンク、通知など、どこから開いても覚える。
  if (openedId !== undefined && openedId !== seenId)
    setState({ seenId: openedId, trail: addToTrail(trail, openedId) });

  useEffect(() => {
    writeTrail(trail);
  }, [trail]);

  const toStep = (step: -1 | 1): FileTrailStep | undefined => {
    const index = findInTrail(trail, step, (id) => files.some((file) => file.id === id));
    const file = index === undefined ? undefined : files.find(({ id }) => id === trail.ids[index]);
    if (index === undefined || file === undefined) return undefined;
    return {
      open: () => {
        // 前に押した分を開き終わるまでは、次へ進まない。
        if (trail.ids[trail.index] !== openedId) return;
        setState({ seenId, trail: { ...trail, index } });
        onOpen(file.id);
      },
      title: file.title,
    };
  };
  const steps = { back: toStep(-1), forward: toStep(1) };

  // 選んでいる箱を矢印のキーで動かす処理より、先に受け取る。
  useWindowEvent(
    "keydown",
    (event) => {
      if (!isTrailKey(event)) return;
      event.preventDefault();
      event.stopPropagation();
      (event.key === "ArrowLeft" ? steps.back : steps.forward)?.open();
    },
    captureOptions,
  );

  return steps;
}

function isTrailKey(event: KeyboardEvent): boolean {
  const { altKey, ctrlKey, key, metaKey, shiftKey, target } = event;
  const isAltOnly = altKey && !(ctrlKey || metaKey || shiftKey);
  if (!isAltOnly || !["ArrowLeft", "ArrowRight"].includes(key)) return false;
  // 文を書いているあいだは、単語ごとに動くキーとして残す。
  if (isEditableTarget(target)) return false;
  return !(target instanceof Element && target.closest("[role=dialog]") !== null);
}

/** 読み直しても続きから戻れるよう、タブごとに残す。 */
function readTrail(): FileTrail {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(storageKey) ?? "null");
    if (typeof value !== "object" || value === null) return emptyFileTrail;
    const { ids, index } = value as Partial<Record<keyof FileTrail, unknown>>;
    if (!Array.isArray(ids) || !Number.isInteger(index)) return emptyFileTrail;
    return { ids: ids.filter((id) => typeof id === "string"), index: Number(index) };
  } catch {
    return emptyFileTrail;
  }
}

function writeTrail(trail: FileTrail): void {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(trail));
  } catch {
    // 残せなくても、開いているあいだは困らない。
  }
}
