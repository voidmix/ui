import { useEffect, useState } from "react";

const TOUCH = "(hover: none) and (pointer: coarse)";

export function useTouch() {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(TOUCH);
    const on = () => setTouch(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return touch;
}
