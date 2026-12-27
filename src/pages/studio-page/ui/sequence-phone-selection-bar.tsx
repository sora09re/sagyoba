import { Menu, UnstyledButton } from "@mantine/core";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BoxSelect,
  Ellipsis,
  MessageSquarePlus,
  MoveRight,
  Pencil,
  Shapes,
  SlidersHorizontal,
  Spline,
  Trash2,
  Ungroup,
} from "lucide-react";
import { type ReactNode, use } from "react";
import { byOrder } from "../../../shared/lib/ordered-items";
import {
  type SequenceDiagram,
  toSequenceSiblingPosition,
} from "../../../entities/sequence-diagram";
import { t } from "../../../shared/lib/i18n";
import { EditElementContext } from "./comments/edit-element-context";
import { CommentOnElementContext } from "./comments/start-comment-context";
import { PhoneBarButton } from "./flowchart-canvas/phone-bar-button";
import { removeSelection, type SequenceCanvasActions } from "./sequence-canvas-actions";
import type { SequenceCanvasSelection } from "./sequence-message-types";
import { toPhoneExtraItems, toPhoneKindChoice, type PhoneKindChoice } from "./sequence-phone-items";

export type SequencePhoneSelectionBarProps = {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly onAddMessage: () => void;
  readonly onConnect: () => void;
  readonly onStartEditing: (selection: SequenceCanvasSelection) => void;
  readonly onWrap: () => void;
  readonly selection: SequenceCanvasSelection;
};

/** スマホで、選んだものの操作を、指の届く画面の下に並べる。 */
export function SequencePhoneSelectionBar(props: SequencePhoneSelectionBarProps) {
  const { actions, diagram, onConnect, onStartEditing, selection } = props;
  const isParticipant = selection.kind === "participant";
  const kindChoice = toPhoneKindChoice(diagram, selection, actions);

  return (
    <div
      aria-label={t("選んだものの操作")}
      className="canvas-toolbar phone-bar phone-selection-bar sequence-phone-selection-bar"
      role="toolbar"
    >
      <PhoneBarButton
        icon={<Pencil size={20} />}
        label={selection.kind === "fragment" ? t("条件") : t("文字")}
        onClick={() => {
          onStartEditing(selection);
        }}
      />
      {isParticipant && (
        <PhoneBarButton icon={<Spline size={20} />} label={t("つなぐ")} onClick={onConnect} />
      )}
      {isParticipant ? <SidewaysButtons {...props} /> : <UpDownButtons {...props} />}
      {kindChoice !== undefined && <KindSelect choice={kindChoice} />}
      {!isParticipant && <CommentButton id={selection.id} />}
      <MoreMenu {...props} />
      <RemoveButton {...props} />
    </div>
  );
}

/** 枠は、中身を残して枠だけを外す。 */
function RemoveButton({ actions, diagram, selection }: SequencePhoneSelectionBarProps) {
  const isFragment = selection.kind === "fragment";

  return (
    <PhoneBarButton
      disabled={selection.kind === "participant" && diagram.participants.length <= 2}
      icon={isFragment ? <Ungroup size={20} /> : <Trash2 size={20} />}
      isDanger={!isFragment}
      label={isFragment ? t("外す") : t("削除")}
      onClick={() => {
        removeSelection(selection, actions);
      }}
    />
  );
}

/** 同じ区切りの中で、1つずつ上下に並べ替える。 */
function UpDownButtons({ actions, diagram, selection }: SequencePhoneSelectionBarProps) {
  const { isFirst, isLast } = toSequenceSiblingPosition(diagram, selection.id);

  return (
    <>
      <PhoneBarButton
        disabled={isFirst}
        icon={<ArrowUp size={20} />}
        label={t("上へ")}
        onClick={() => {
          actions.onMoveMessage(selection.id, "up");
        }}
      />
      <PhoneBarButton
        disabled={isLast}
        icon={<ArrowDown size={20} />}
        label={t("下へ")}
        onClick={() => {
          actions.onMoveMessage(selection.id, "down");
        }}
      />
    </>
  );
}

function SidewaysButtons({ actions, diagram, selection }: SequencePhoneSelectionBarProps) {
  const ordered = diagram.participants.toSorted(byOrder);

  return (
    <>
      <PhoneBarButton
        disabled={ordered[0]?.id === selection.id}
        icon={<ArrowLeft size={20} />}
        label={t("左へ")}
        onClick={() => {
          actions.onMoveParticipant(selection.id, "left");
        }}
      />
      <PhoneBarButton
        disabled={ordered.at(-1)?.id === selection.id}
        icon={<ArrowRight size={20} />}
        label={t("右へ")}
        onClick={() => {
          actions.onMoveParticipant(selection.id, "right");
        }}
      />
    </>
  );
}

/** 見た目はほかのボタンと同じで、押すとスマホの選択の画面が出る。 */
function KindSelect({ choice }: { readonly choice: PhoneKindChoice }) {
  return (
    <span className="phone-bar-action mantine-UnstyledButton-root sequence-phone-kind">
      <Shapes size={20} />
      {t("種類")}
      <select
        aria-label={choice.label}
        value={choice.value}
        onChange={(event) => {
          choice.onChange(event.currentTarget.value);
        }}
      >
        {choice.options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function CommentButton({ id }: { readonly id: string }): ReactNode {
  const commentOn = use(CommentOnElementContext);

  return commentOn === undefined ? undefined : (
    <PhoneBarButton
      icon={<MessageSquarePlus size={20} />}
      label={t("コメント")}
      onClick={() => {
        commentOn(id);
      }}
    />
  );
}

/** 帯に並べきれない操作。 */
function MoreMenu({
  actions,
  diagram,
  onAddMessage,
  onStartEditing,
  onWrap,
  selection,
}: SequencePhoneSelectionBarProps) {
  const commentOn = use(CommentOnElementContext);
  const edit = use(EditElementContext);

  return (
    <Menu position="top-end" shadow="md" width={240} withinPortal>
      <Menu.Target>
        <UnstyledButton aria-label={t("ほかの操作")} className="phone-bar-action">
          <Ellipsis size={20} />
          {t("ほか")}
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className="phone-bar-menu">
        {selection.kind === "participant" && commentOn !== undefined && (
          <Menu.Item
            leftSection={<MessageSquarePlus size={16} />}
            onClick={() => {
              commentOn(selection.id);
            }}
          >
            {t("コメント")}
          </Menu.Item>
        )}
        {toPhoneExtraItems({ actions, diagram, onStartEditing, selection }).map((item) => (
          <Menu.Item key={item.label} leftSection={item.icon} onClick={item.onClick}>
            {item.label}
          </Menu.Item>
        ))}
        {selection.kind !== "participant" && (
          <>
            <Menu.Item leftSection={<MoveRight size={16} />} onClick={onAddMessage}>
              {t("すぐ下にメッセージを追加")}
            </Menu.Item>
            <Menu.Item leftSection={<BoxSelect size={16} />} onClick={onWrap}>
              {t("枠で囲む")}
            </Menu.Item>
          </>
        )}
        {edit !== undefined && (
          <Menu.Item leftSection={<SlidersHorizontal size={16} />} onClick={edit}>
            {t("ほかの項目を編集")}
          </Menu.Item>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
