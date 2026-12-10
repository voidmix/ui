import type { KeyboardEvent } from "react";

export function scrollOverflowWithKeys(event: KeyboardEvent<HTMLElement>) {
  const owner = event.currentTarget;
  if (event.target !== owner || event.altKey || event.ctrlKey || event.metaKey) return;
  if (owner.scrollWidth <= owner.clientWidth) return;

  const width = Math.max(40, Math.round(owner.clientWidth / 4));
  switch (event.key) {
    case "ArrowLeft":
      owner.scrollBy({ left: -width, behavior: "instant" });
      break;
    case "ArrowRight":
      owner.scrollBy({ left: width, behavior: "instant" });
      break;
    default:
      return;
  }
  event.preventDefault();
}
