import { useMediaQuery } from "@mantine/hooks";

const phoneQuery = "(max-width: 760px) and (pointer: coarse)";
const readAtOnce = { getInitialValueInEffect: false };

/** 指で使う狭い画面か。押したときだけ読むので、幅が変わっても描き直さない。 */
export function isPhone(): boolean {
  return matchMedia(phoneQuery).matches;
}

/** 指で使う狭い画面か。幅が変わると描き直す。 */
export function useIsPhone(): boolean {
  return useMediaQuery(phoneQuery, false, readAtOnce);
}
