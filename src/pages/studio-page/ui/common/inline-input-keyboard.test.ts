import { describe, expect, it, vi } from "vite-plus/test";
import { handleInlineInputKeyDown, handleInlineTextareaKeyDown } from "./inline-input-keyboard";

const toNativeEvent = (isComposing: boolean, keyCode = 0) => ({ isComposing, keyCode });

describe("inline input keyboard behavior", () => {
  it.each([
    { key: "Enter", isComposing: false, keyCode: 13, value: "edited", blurs: 1 },
    { key: "Escape", isComposing: false, keyCode: 27, value: "original", blurs: 1 },
    { key: "Enter", isComposing: true, keyCode: 13, value: "edited", blurs: 0 },
    { key: "Escape", isComposing: true, keyCode: 27, value: "edited", blurs: 0 },
    { key: "Enter", isComposing: false, keyCode: 229, value: "edited", blurs: 0 },
    { key: "ArrowLeft", isComposing: false, keyCode: 37, value: "edited", blurs: 0 },
  ])(
    "handles $key with composition=$isComposing keyCode=$keyCode",
    ({ key, isComposing, keyCode, value, blurs }) => {
      const valuesOnBlur: string[] = [];
      const input = {
        value: "edited",
        defaultValue: "original",
        blur: vi.fn<() => void>(() => {
          valuesOnBlur.push(input.value);
        }),
      };
      handleInlineInputKeyDown({
        key,
        nativeEvent: toNativeEvent(isComposing, keyCode),
        currentTarget: input,
      });
      expect(input.value).toBe(value);
      expect(input.blur).toHaveBeenCalledTimes(blurs);
      expect(valuesOnBlur).toEqual(Array.from({ length: blurs }, () => value));
    },
  );
});

describe("line break field keyboard behavior", () => {
  it.each([
    {
      key: "Enter",
      shiftKey: false,
      isComposing: false,
      keyCode: 13,
      value: "edited",
      blurs: 1,
      prevents: 1,
    },
    {
      key: "Enter",
      shiftKey: true,
      isComposing: false,
      keyCode: 13,
      value: "edited",
      blurs: 0,
      prevents: 0,
    },
    {
      key: "Enter",
      shiftKey: false,
      isComposing: true,
      keyCode: 13,
      value: "edited",
      blurs: 0,
      prevents: 0,
    },
    {
      key: "Enter",
      shiftKey: false,
      isComposing: false,
      keyCode: 229,
      value: "edited",
      blurs: 0,
      prevents: 0,
    },
    {
      key: "Escape",
      shiftKey: false,
      isComposing: false,
      keyCode: 27,
      value: "original",
      blurs: 1,
      prevents: 0,
    },
    {
      key: "Escape",
      shiftKey: false,
      isComposing: true,
      keyCode: 27,
      value: "edited",
      blurs: 0,
      prevents: 0,
    },
  ])(
    "handles $key with shift=$shiftKey composition=$isComposing keyCode=$keyCode",
    ({ key, shiftKey, isComposing, keyCode, value, blurs, prevents }) => {
      const blur = vi.fn<() => void>();
      const preventDefault = vi.fn<() => void>();
      const currentTarget = { value: "edited", defaultValue: "original", blur };
      handleInlineTextareaKeyDown({
        key,
        shiftKey,
        nativeEvent: toNativeEvent(isComposing, keyCode),
        currentTarget,
        preventDefault,
      });
      expect(currentTarget.value).toBe(value);
      expect(blur).toHaveBeenCalledTimes(blurs);
      expect(preventDefault).toHaveBeenCalledTimes(prevents);
    },
  );
});
