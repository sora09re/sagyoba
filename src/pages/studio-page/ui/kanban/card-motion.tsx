import { Component, createRef, type RefObject } from "react";
import type { KanbanColumn } from "../../../../entities/kanban";
import { findKanbanChanges, type KanbanChanges } from "./kanban-changes";
import type { OwnEdit } from "./use-board-edit";

type CardMotionProps = {
  readonly boardRef: RefObject<HTMLElement | null>;
  readonly columns: readonly KanbanColumn[];
  readonly ownEditRef: RefObject<OwnEdit | undefined>;
  readonly text: string;
};

type OldCard = {
  readonly box: DOMRect;
  readonly element: HTMLElement;
  readonly isFlying: boolean;
  /** 列の外から見える範囲に収めた位置。 */
  readonly shownBox: DOMRect;
};
type OldCards = ReadonlyMap<string, OldCard>;

type Motion = {
  readonly changes: KanbanChanges;
  readonly droppedId: string | undefined;
  readonly duration: number;
  readonly flights: HTMLElement;
  /** この画面でした編集なら、光らせない。 */
  readonly isOwn: boolean;
  readonly isReduced: boolean;
};

const motionId = "kanban-motion";
/** 自分で動かしたときは、待たせない。 */
const ownDuration = 200;
/** AI などが動かしたときは、どこからどこへ動いたかを目で追える長さにする。 */
const outsideDuration = 450;
const easeOut = "cubic-bezier(0.23, 1, 0.32, 1)";
const easeInOut = "cubic-bezier(0.77, 0, 0.175, 1)";

/**
 * カードが増える・消える・動くところを見せる。AI などが変えたカードは、図と同じ色で光らせる。
 * 書き換わる直前の位置を読めるのは getSnapshotBeforeUpdate だけなので、クラスで書く。
 */
export class CardMotion extends Component<CardMotionProps> {
  /** 列の間を動くカードの写しを置く所。 */
  private readonly flightsRef = createRef<HTMLDivElement>();

  /** 文が変わらないときは、空を返して何も動かさない。 */
  override getSnapshotBeforeUpdate(before: CardMotionProps): OldCards {
    const board = this.props.boardRef.current;
    return board === null || before.text === this.props.text ? new Map() : readOldCards(board);
  }

  override componentDidUpdate(before: CardMotionProps, _: unknown, old: OldCards) {
    const { boardRef, columns, ownEditRef, text } = this.props;
    const board = boardRef.current;
    const flights = this.flightsRef.current;
    if (before.text === text || board === null || flights === null) return;
    const ownEdit = ownEditRef.current?.text === text ? ownEditRef.current : undefined;
    playMotion(board, old, {
      changes: findKanbanChanges(before.columns, columns),
      droppedId: ownEdit?.droppedId,
      duration: ownEdit === undefined ? outsideDuration : ownDuration,
      flights,
      isOwn: ownEdit !== undefined,
      isReduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
  }

  override render() {
    return <div ref={this.flightsRef} inert className="kanban-flights" />;
  }
}

function playMotion(board: HTMLElement, old: OldCards, motion: Motion) {
  const { changes, droppedId, flights, isOwn } = motion;
  const cards = readCards(board);
  stopMotion(cards, flights);
  // 位置をすべて読んでから動かし、カードごとに配置を計算し直さないようにする。
  const places = cards.map((card) => ({
    box: card.getBoundingClientRect(),
    card,
    id: card.dataset.cardId ?? "",
  }));
  for (const { box, card, id } of places) {
    const from = old.get(id);
    if (changes.added.has(id)) appear(card, motion);
    else if (from !== undefined && id !== droppedId) moveCard(card, box, from, motion);
    if (!isOwn && changes.changed.has(id)) glow(card, motion);
  }
  for (const id of changes.removed) fadeAway(old.get(id), motion);
}

function readCards(board: HTMLElement): readonly HTMLElement[] {
  return [...board.querySelectorAll<HTMLElement>("[data-card-id]")];
}

/** 動いている途中なら、その途中の位置を読む。 */
function readOldCards(board: HTMLElement): OldCards {
  const cards = new Map<string, OldCard>();
  for (const element of readCards(board)) {
    const box = element.getBoundingClientRect();
    const shownBox = toShownBox(element);
    cards.set(element.dataset.cardId ?? "", { box, element, isFlying: false, shownBox });
  }
  for (const element of board.querySelectorAll<HTMLElement>("[data-flying-card-id]")) {
    const box = element.getBoundingClientRect();
    cards.set(element.dataset.flyingCardId ?? "", { box, element, isFlying: true, shownBox: box });
  }
  return cards;
}

/** 列の中で隠れているカードは、列の端にあることにして、列の外から飛び出さないようにする。 */
function toShownBox(card: HTMLElement): DOMRect {
  const box = card.getBoundingClientRect();
  const list = card.closest(".kanban-cards")?.getBoundingClientRect();
  if (list === undefined) return box;
  const top = Math.max(list.top - box.height, Math.min(box.top, list.bottom));
  return new DOMRect(box.x, top, box.width, box.height);
}

function stopMotion(cards: readonly HTMLElement[], flights: HTMLElement) {
  flights.replaceChildren();
  for (const animation of cards.flatMap((card) => card.getAnimations())) {
    if (animation.id === motionId) animation.cancel();
  }
}

function moveCard(card: HTMLElement, box: DOMRect, old: OldCard, motion: Motion) {
  // 列を移ったカードは作り直されている。
  const isInOtherColumn = old.isFlying || old.element !== card;
  if (isInOtherColumn) {
    if (motion.isReduced) appear(card, motion);
    else fly(card, old, motion);
  } else if (!motion.isReduced) slide(card, box, old, motion);
}

function slide(card: HTMLElement, box: DOMRect, old: OldCard, { duration }: Motion) {
  const x = old.box.x - box.x;
  const y = old.box.y - box.y;
  if (x === 0 && y === 0) return;
  card.animate(
    { transform: [`translate(${x}px, ${y}px)`, "none"] },
    { duration, easing: easeInOut, id: motionId },
  );
}

function appear(card: HTMLElement, { duration, isReduced }: Motion) {
  card.animate(
    { opacity: [0, 1], transform: [isReduced ? "none" : "scale(0.95)", "none"] },
    {
      duration,
      easing: easeOut,
      id: motionId,
    },
  );
}

/** 列の外は切れて見えないので、写しを上に重ねて動かし、着くまで本物を隠す。 */
function fly(card: HTMLElement, { shownBox: box }: OldCard, { duration, flights }: Motion) {
  const to = toShownBox(card);
  const copy = putCopy(card, to, flights);
  copy.dataset.flyingCardId = card.dataset.cardId;
  const from = `translate(${box.x - to.x}px, ${box.y - to.y}px)`;
  const timing = { duration, easing: easeInOut };
  card.animate({ opacity: [0, 0] }, { duration, id: motionId });
  removeAfter(copy, copy.animate([{ transform: from }, { transform: "none" }], timing));
}

function fadeAway(old: OldCard | undefined, { duration, flights, isReduced }: Motion) {
  if (old === undefined) return;
  const copy = putCopy(old.element, old.shownBox, flights);
  const transform = ["none", isReduced ? "none" : "scale(0.95)"];
  removeAfter(copy, copy.animate({ opacity: [1, 0], transform }, { duration, easing: easeOut }));
}

function putCopy(card: HTMLElement, box: DOMRect, flights: HTMLElement): HTMLElement {
  const copy = document.importNode(card, true);
  delete copy.dataset.cardId;
  delete copy.dataset.flyingCardId;
  const frame = flights.getBoundingClientRect();
  Object.assign(copy.style, {
    height: `${box.height}px`,
    left: `${box.x - frame.x}px`,
    top: `${box.y - frame.y}px`,
    width: `${box.width}px`,
  });
  flights.append(copy);
  return copy;
}

function removeAfter(copy: HTMLElement, animation: Animation) {
  animation.addEventListener("finish", () => {
    copy.remove();
  });
}

/** 変わった所を後からでも見つけられるよう、着いてから数回光らせる。 */
function glow(card: HTMLElement, { duration, isReduced }: Motion) {
  card.animate(
    {
      boxShadow: [
        "0 0 0 2px rgb(245 158 11 / 90%)",
        `0 0 0 ${isReduced ? 2 : 8}px rgb(245 158 11 / 0%)`,
      ],
    },
    // 動きを減らす設定では、点滅させず、一度だけゆっくり消す。
    {
      delay: duration,
      duration: isReduced ? 3600 : 900,
      easing: "ease-out",
      iterations: isReduced ? 1 : 4,
    },
  );
}
