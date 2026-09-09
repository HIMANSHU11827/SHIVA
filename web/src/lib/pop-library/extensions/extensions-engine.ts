export interface PopExtensionEntry {
  name: string;
  enabled: boolean;
}

function readEntry(item: unknown): PopExtensionEntry | null {
  if (typeof item === "string") {
    const name = item.trim();
    return name.length > 0 ? { name, enabled: true } : null;
  }
  if (typeof item === "object" && item !== null) {
    const record = item as Record<string, unknown>;
    const name = record["name"];
    if (typeof name !== "string") return null;
    const trimmed = name.trim();
    if (trimmed.length === 0) return null;
    return { name: trimmed, enabled: record["enabled"] !== false };
  }
  return null;
}

export function normalizeExtensions(input: unknown): PopExtensionEntry[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const entries: PopExtensionEntry[] = [];
  for (const item of input) {
    const entry = readEntry(item);
    if (entry === null || seen.has(entry.name)) continue;
    seen.add(entry.name);
    entries.push(entry);
  }
  return entries;
}
