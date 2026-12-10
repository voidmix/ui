export function getActiveElement(root?: Document | ShadowRoot | null): Element | null {
  const target = root ?? (typeof document === "undefined" ? null : document);
  let active = target?.activeElement ?? null;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

export function getEventTarget(event: Event): EventTarget | null {
  return event.composedPath?.()[0] ?? event.target;
}

export function getElementFromPoint(x: number, y: number): Element | null {
  if (typeof document === "undefined") return null;
  let element = document.elementFromPoint(x, y);
  while (element?.shadowRoot) {
    const inner = element.shadowRoot.elementFromPoint?.(x, y);
    if (!inner || inner === element) break;
    element = inner;
  }
  return element;
}
