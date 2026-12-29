import { useState } from "react";
import type { SequenceCanvasSelection } from "./sequence-message-types";

type Select = (next?: SequenceCanvasSelection, additive?: boolean) => void;

/**
 * 参加者を2つ順に押して、メッセージを作る。指で縦線を引っぱると、画面のスクロールになるため。
 * つなぐ元は選んだままにしておき、ほかのものや何もない所を押したら、つなぐのをやめる。
 */
export function useSequenceTapConnection({
  onConnect,
  select,
  selection,
}: {
  readonly onConnect: (fromParticipantId: string, toParticipantId: string) => void;
  readonly select: Select;
  readonly selection: SequenceCanvasSelection | undefined;
}) {
  const [sourceId, setSourceId] = useState<string>();
  const source =
    selection?.kind === "participant" && selection.id === sourceId ? selection : undefined;
  const selectOrConnect: Select = (next, additive) => {
    setSourceId(undefined);

    if (source !== undefined && next?.kind === "participant") {
      onConnect(source.id, next.id);
    } else {
      select(next, additive);
    }
  };

  return {
    cancel: () => {
      setSourceId(undefined);
    },
    isConnecting: source !== undefined,
    /** 縦線も、つなぐ相手として押せる。つないでいないときは何もしない。 */
    pressLifeline: (participantId: string) => {
      if (source !== undefined) {
        selectOrConnect({ id: participantId, kind: "participant" });
      }
    },
    select: selectOrConnect,
    start: () => {
      setSourceId(selection?.id);
    },
  };
}
