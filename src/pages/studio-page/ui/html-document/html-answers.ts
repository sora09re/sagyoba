import { AnswersSchema, type Answers } from "#shared/sync-protocol.ts";
import { AnswerKeySchema, AnswerTextSchema, type AnswerKey } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** 秘密の文字は残さない。ファイルは、ブラウザの決まりで元に戻せない。 */
const skippedTypes = ["button", "file", "hidden", "image", "password", "reset", "submit"];
const skippedInputs = skippedTypes.map((type) => `[type="${type}" i]`).join(",");
const controlSelector = `textarea, select, input:not(${skippedInputs})`;

export function hasControls(page: Document): boolean {
  return page.querySelector(controlSelector) !== null;
}

/** 残しておいた内容に戻す。変わっていない所や、なくなった所には触らない。 */
export function restoreAnswers(page: Document, answers: Answers): void {
  for (const [key, control] of listControls(page)) {
    const answer = answers[key];
    if (answer === undefined) continue;
    if (isSelect(control)) selectOptions(control, answer);
    else if (isChoice(control)) control.checked = answer === true;
    // 同じ中身なら、書いている位置を動かさない。
    else if (typeof answer === "string" && control.value !== answer) control.value = answer;
  }
}

function selectOptions(control: HTMLSelectElement, answer: Answers[AnswerKey]): void {
  if (typeof answer !== "object") return;
  for (const option of control.options) {
    option.selected = answer.some((value) => value === option.value);
  }
}

/** 今の内容。target を渡すと、それを変えたことで変わる所だけにする。 */
export function readAnswers(page: Document, target?: EventTarget | null): Answers {
  const changed = listControls(page).filter(
    ([, control]) => target === undefined || control === target || isSameRadio(control, target),
  );
  return AnswersSchema.parse(
    Object.fromEntries(changed.map(([key, control]) => [key, readControl(control)])),
  );
}

/** AI に送る文。ラジオボタンとチェックボックスは、まとまりごとに1行にする。 */
export function toAnswerText(page: Document): string {
  const lines = new Map<string, string[]>();
  for (const [key, control] of listControls(page)) {
    const question = toQuestion(control, key);
    const texts = lines.get(question) ?? [];
    lines.set(question, [...texts, ...toAnswerTexts(control, key)]);
  }
  return [
    t("HTML のフォームに入力した回答です。"),
    ...[...lines].map(
      ([question, texts]) =>
        `${question}: ${texts.length === 0 ? t("（未回答）") : texts.join(", ")}`,
    ),
  ].join("\n");
}

/** 同じ名前の部品が並んでいても見分けられるよう、重なったら番号を付ける。 */
function listControls(page: Document): readonly (readonly [AnswerKey, Control])[] {
  const counts = new Map<string, number>();
  return [...page.querySelectorAll<Control>(controlSelector)].map((control) => {
    const value = isSelect(control) || !isChoice(control) ? "" : `=${control.value}`;
    const base = (control.id || `${control.name || control.localName}${value}`).slice(0, 400);
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    return [AnswerKeySchema.parse(count === 1 ? base : `${base}#${count}`), control];
  });
}

function readControl(control: Control): boolean | string | readonly string[] {
  if (isSelect(control)) return [...control.selectedOptions].map(({ value }) => value);
  return isChoice(control) ? control.checked : AnswerTextSchema.parse(control.value);
}

// 枠の中の部品は別の画面のものなので、instanceof では見分けられない。
function isSelect(control: Control): control is HTMLSelectElement {
  return control.localName === "select";
}

function isChoice(control: Control): control is HTMLInputElement {
  return control.type === "checkbox" || control.type === "radio";
}

/** 1つ選ぶと、同じまとまりの、ほかのラジオボタンの選択が外れる。 */
function isSameRadio(control: Control, target: EventTarget | null | undefined): boolean {
  if (control.type !== "radio" || control.name === "") return false;
  const other = target as Partial<Control> | null | undefined;
  return other?.type === "radio" && other.name === control.name && other.form === control.form;
}

function toQuestion(control: Control, key: AnswerKey): string {
  const group = !isSelect(control) && isChoice(control) ? toGroupName(control) : undefined;
  return group ?? toLabel(control) ?? key;
}

/** ラジオボタンとチェックボックスの、まとまりの名前。 */
function toGroupName(control: HTMLInputElement): string | undefined {
  const legend = control.closest("fieldset")?.querySelector("legend");
  return toText(legend?.textContent) ?? toText(control.name);
}

function toAnswerTexts(control: Control, key: AnswerKey): readonly string[] {
  if (isSelect(control)) return [...control.selectedOptions].map(({ text }) => text);
  if (isChoice(control)) return control.checked ? [toLabel(control) ?? key] : [];
  return control.value.trim() === "" ? [] : [control.value.trim()];
}

function toLabel(control: Control): string | undefined {
  const label = control.labels?.[0];
  return toText(readLabel(label)) ?? toText(control.getAttribute("aria-label"));
}

/** 部品を囲んだラベルから、書いた文や選択肢を除いた文字。 */
function readLabel(label: HTMLLabelElement | undefined): string {
  return [...(label?.childNodes ?? [])]
    .filter(({ nodeName }) => !["INPUT", "SELECT", "TEXTAREA"].includes(nodeName))
    .map(({ textContent }) => textContent ?? "")
    .join("");
}

/** 空白をまとめる。何も書いていなければ undefined。 */
function toText(text: string | null | undefined): string | undefined {
  const shown = text?.replaceAll(/\s+/gu, " ").trim() ?? "";
  return shown === "" ? undefined : shown;
}
