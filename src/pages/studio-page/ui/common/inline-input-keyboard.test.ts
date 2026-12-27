import { describe, expect, it, vi } from "vite-plus/test";
import { handleInlineInputKeyDown, handleInlineTextareaKeyDown } from "./inline-input-keyboard";

const toNativeEvent = (isComposing: boolean) => ({ isComposing, keyCode: 0 });

describe("inline input keyboard behavior", () => {
  it.each([
    { key: "Enter", isComposing: false, value: "edited", blurs: 1 },
    { key: "Escape", isComposing: false, value: "original", blurs: 1 },
    { key: "Enter", isComposing: true, value: "edited", blurs: 0 },
    { key: "Escape", isComposing: true, value: "edited", blurs: 0 },
    { key: "ArrowLeft", isComposing: false, value: "edited", blurs: 0 },
  ])("handles $key with composition=$isComposing", ({ key, isComposing, value, blurs }) => {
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
      nativeEvent: toNativeEvent(isComposing),
      currentTarget: input,
    });
    expect(input.value).toBe(value);
    expect(input.blur).toHaveBeenCalledTimes(blurs);
    expect(valuesOnBlur).toEqual(Array.from({ length: blurs }, () => value));
  });
});

describe("line break field keyboard behavior", () => {
  it.each([
    { key: "Enter", shiftKey: false, isComposing: false, value: "edited", blurs: 1, prevents: 1 },
    { key: "Enter", shiftKey: true, isComposing: false, value: "edited", blurs: 0, prevents: 0 },
    { key: "Enter", shiftKey: false, isComposing: true, value: "edited", blurs: 0, prevents: 0 },
    {
      key: "Escape",
      shiftKey: false,
      isComposing: false,
      value: "original",
      blurs: 1,
      prevents: 0,
    },
    { key: "Escape", shiftKey: false, isComposing: true, value: "edited", blurs: 0, prevents: 0 },
  ])(
    "handles $key with shift=$shiftKey and composition=$isComposing",
    ({ key, shiftKey, isComposing, value, blurs, prevents }) => {
      const blur = vi.fn<() => void>();
      const preventDefault = vi.fn<() => void>();
      const currentTarget = { value: "edited", defaultValue: "original", blur };
      handleInlineTextareaKeyDown({
        key,
        shiftKey,
        nativeEvent: toNativeEvent(isComposing),
        currentTarget,
        preventDefault,
      });
      expect(currentTarget.value).toBe(value);
      expect(blur).toHaveBeenCalledTimes(blurs);
      expect(preventDefault).toHaveBeenCalledTimes(prevents);
    },
  );
});
