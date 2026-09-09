export interface PopSkillEntry {
  name: string;
}

function readName(item: unknown): string | null {
  if (typeof item === "string") return item;
  if (typeof item === "object" && item !== null) {
    const name = (item as Record<string, unknown>)["name"];
    if (typeof name === "string") return name;
  }
  return null;
}

export function normalizeSkills(input: unknown): PopSkillEntry[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const entries: PopSkillEntry[] = [];
  for (const item of input) {
    const raw = readName(item);
    if (raw === null) continue;
    const name = raw.trim();
    if (name.length === 0 || seen.has(name)) continue;
    seen.add(name);
    entries.push({ name });
  }
  return entries;
}
