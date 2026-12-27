import { Checkbox, TextInput } from "@mantine/core";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { toComparable } from "../../model/file-search/comparable-text";

type ColumnFilterProps = {
  readonly filter: ReadonlySet<string> | undefined;
  readonly isCheckbox: boolean;
  readonly onChange: (values: ReadonlySet<string>) => void;
  readonly values: readonly string[];
};

const noValues: ReadonlySet<string> = new Set();
const maxShown = 50;
const searchableCount = 8;

/** 選んだ値の行だけを出す。1つも選ばなければ、すべて出す。 */
export function ColumnFilter({
  filter = noValues,
  isCheckbox,
  onChange,
  values,
}: ColumnFilterProps) {
  const [query, setQuery] = useState("");
  // 選んだ後に表から消えた値も、外せるように残す。
  const all = [...new Set([...filter, ...values])];
  const found = all.filter((value) => toComparable(value).includes(toComparable(query)));
  return (
    <fieldset className="table-column-filter">
      <legend>{t("この値だけを表示")}</legend>
      {all.length > searchableCount && (
        <TextInput
          aria-label={t("値を探す")}
          placeholder={t("値を探す")}
          size="xs"
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
          }}
        />
      )}
      <div>
        {found.slice(0, maxShown).map((value) => (
          <Checkbox
            key={value}
            checked={filter.has(value)}
            label={toValueLabel(value, isCheckbox)}
            size="xs"
            onChange={(event) => {
              const next = new Set(filter);
              if (event.currentTarget.checked) next.add(value);
              else next.delete(value);
              onChange(next);
            }}
          />
        ))}
        {found.length > maxShown && <p>{t("ほか{0}件", found.length - maxShown)}</p>}
      </div>
    </fieldset>
  );
}

function toValueLabel(value: string, isCheckbox: boolean): string {
  if (isCheckbox && value === "true") return t("チェックあり");
  if (isCheckbox && value === "false") return t("チェックなし");
  return value === "" ? t("（空）") : value;
}
