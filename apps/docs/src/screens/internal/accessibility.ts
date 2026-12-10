import { useEffect, useRef, useState } from "react";

export function useWindowKeyDown(onKey: (event: KeyboardEvent) => void) {
  const keyRef = useRef(onKey);
  keyRef.current = onKey;
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
}

export function useAnnouncement() {
  const [said, setSaid] = useState("");
  const announce = (text: string) => {
    setSaid("");
    window.setTimeout(() => setSaid(text), 30);
  };
  return [said, announce] as const;
}
