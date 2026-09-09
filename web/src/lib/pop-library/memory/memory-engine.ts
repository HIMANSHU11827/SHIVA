export interface MemoryCard {
  text: string;
  tags: string[];
}

function toTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const tag = entry.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeMemory(
  widgetData: Record<string, unknown> | undefined,
): MemoryCard {
  const text = toText(widgetData?.["text"]) || toText(widgetData?.["body"]);
  return { text, tags: toTags(widgetData?.["tags"]) };
}

export function isEmpty(card: MemoryCard): boolean {
  return card.text === "" && card.tags.length === 0;
}
