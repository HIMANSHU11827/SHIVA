export interface PopFileEntry {
  name: string;
  count: number;
}

function asCleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return 0;
}

function pushEntry(into: PopFileEntry[], item: unknown): void {
  if (typeof item === "string") {
    const name = asCleanName(item);
    if (name !== null) into.push({ name, count: 0 });
    return;
  }
  if (typeof item === "object" && item !== null) {
    const record = item as Record<string, unknown>;
    const name =
      asCleanName(record["name"]) ??
      asCleanName(record["path"]) ??
      asCleanName(record["file"]);
    if (name === null) return;
    const count =
      asCount(record["count"]) ||
      asCount(record["uses"]) ||
      asCount(record["hits"]) ||
      asCount(record["lines"]);
    into.push({ name, count });
  }
}

export function normalizeFiles(input: unknown): PopFileEntry[] {
  if (!Array.isArray(input)) return [];
  const entries: PopFileEntry[] = [];
  for (const item of input) pushEntry(entries, item);
  return entries;
}

/** Look through common widget-data keys for a file list. */
export function extractFiles(
  widgetData?: Record<string, unknown>,
): PopFileEntry[] {
  if (!widgetData) return [];
  for (const key of ["files", "fileList", "items", "entries", "documents"]) {
    const entries = normalizeFiles(widgetData[key]);
    if (entries.length > 0) return entries;
  }
  return [];
}

export function totalFileCount(files: PopFileEntry[]): number {
  return files.reduce((sum, file) => sum + file.count, 0);
}

export function maxFileCount(files: PopFileEntry[]): number {
  return files.reduce((max, file) => Math.max(max, file.count), 0);
}

export function fileBarPercent(count: number, max: number): number {
  if (!Number.isFinite(count) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((count / max) * 100)));
}
