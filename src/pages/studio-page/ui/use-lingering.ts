import { useEffect, useState } from "react";

/** 閉じた後も、動きが終わるまでのあいだ（milliseconds）は true のままにする。開くときはすぐに true にする。 */
export function useLingering(isOpen: boolean, milliseconds: number): boolean {
  const [isLingering, setIsLingering] = useState(isOpen);
  if (isOpen && !isLingering) setIsLingering(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLingering(isOpen);
    }, milliseconds);
    return () => {
      clearTimeout(timer);
    };
  }, [isOpen, milliseconds]);

  return isOpen || isLingering;
}
