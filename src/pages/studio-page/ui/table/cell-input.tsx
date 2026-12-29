import { Combobox, Textarea, useCombobox } from "@mantine/core";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import { isPhone } from "../comments/is-phone";
import { MentionOptions } from "../comments/mention-options";
import { useFileLinks } from "../comments/use-file-links";
import { readCopiedTable } from "./copied-table";
import { isTypingKey } from "../../../../shared/lib/keyboard";

/** 決めた後に、フォーカスを移す向き。 */
export type NextCell = "down" | "left" | "right" | "stay";

type CellInputProps = {
  /** その列ですでに使った値。 */
  readonly candidates: readonly string[];
  readonly label: string;
  readonly onCancel: () => void;
  readonly onCommit: (text: string, next: NextCell | undefined) => void;
  readonly onPasteCells: (cells: readonly (readonly string[])[]) => void;
  readonly text: string;
};

/** セルの入力欄。Enter、Tab、外を押すと決まり、Escape でやめる。Shift+Enter で改行する。 */
export function CellInput({
  candidates,
  label,
  onCancel,
  onCommit,
  onPasteCells,
  text,
}: CellInputProps) {
  const [draft, setDraft] = useState(text);
  const links = useFileLinks(setDraft);
  const isLinking = links.candidates.length > 0;
  const isClosedRef = useRef(false);
  const combobox = useCombobox({ defaultOpened: true });
  // 開いてすぐは、今の値を別の値に変えられるよう、すべて出す。
  const options = candidates.filter((value) => draft === text || value.includes(draft));
  const close = (finish: () => void) => {
    if (isClosedRef.current) return;
    isClosedRef.current = true;
    finish();
  };
  const commit = (value: string, next?: NextCell) => {
    close(() => {
      onCommit(value, next);
    });
  };
  const isChoosing = () => combobox.dropdownOpened && combobox.getSelectedOptionIndex() !== -1;
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // 変換を確定する Enter や、やめる Escape では閉じない。
    if (isTypingKey(event.nativeEvent) || links.handleKey(event)) return;
    if (event.key === "Enter" && isChoosing()) return;
    const next = toNextCell(event);
    if (next === undefined && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (next === undefined) close(onCancel);
    else commit(draft, next);
  };
  return (
    <Combobox
      store={combobox}
      onOptionSubmit={(value) => {
        const input = combobox.targetRef.current;
        if (!isLinking) commit(value, "stay");
        else if (input instanceof HTMLTextAreaElement) links.choose(input, value);
      }}
    >
      <Combobox.Target withKeyboardNavigation={!isLinking && options.length > 0}>
        <Textarea
          ref={focusWhenShown}
          autosize
          aria-label={label}
          className="table-cell-input"
          minRows={1}
          value={draft}
          variant="unstyled"
          onBlur={() => {
            commit(draft);
          }}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            links.read(event.currentTarget);
            combobox.openDropdown();
            combobox.resetSelectedOption();
          }}
          onKeyDown={onKeyDown}
          onPaste={(event) => {
            const cells = readCopiedTable(event.clipboardData);
            if (cells === undefined) return;
            event.preventDefault();
            close(() => {
              onPasteCells(cells);
            });
          }}
        />
      </Combobox.Target>
      <CellOptions links={links} values={options} />
    </Combobox>
  );
}

/** @ を打っているあいだはファイルを、それ以外ではその列の値を出す。 */
function CellOptions({
  links: { activeIndex, candidates },
  values,
}: {
  readonly links: ReturnType<typeof useFileLinks>;
  readonly values: readonly string[];
}) {
  const optionId = useId();
  if (candidates.length === 0) return <Candidates values={values} />;
  return (
    <Combobox.Dropdown className="file-link-list">
      <MentionOptions
        activeIndex={activeIndex}
        candidates={candidates}
        label={t("リンクするファイル")}
        optionId={optionId}
      />
    </Combobox.Dropdown>
  );
}

function Candidates({ values }: { readonly values: readonly string[] }) {
  return (
    <Combobox.Dropdown hidden={values.length === 0}>
      <Combobox.Options className="table-candidates">
        {values.map((value) => (
          <Combobox.Option key={value} value={value}>
            {value}
          </Combobox.Option>
        ))}
      </Combobox.Options>
    </Combobox.Dropdown>
  );
}

function toNextCell({ key, shiftKey }: KeyboardEvent): NextCell | undefined {
  if (key === "Tab") return shiftKey ? "left" : "right";
  // スマホのキーボードには Shift+Enter がないので、Enter は改行にし、外を押して決める。
  return key === "Enter" && !shiftKey && !isPhone() ? "down" : undefined;
}

function focusWhenShown(input: HTMLTextAreaElement | null): void {
  input?.focus();
  input?.setSelectionRange(input.value.length, input.value.length);
}
