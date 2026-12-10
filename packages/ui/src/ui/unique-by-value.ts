export function uniqueByValue<Item extends { value: string }>(items: Item[]): Item[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  return items.filter((item) => {
    if (item?.value == null || seen.has(item.value)) return false;
    seen.add(item.value);
    return true;
  });
}
