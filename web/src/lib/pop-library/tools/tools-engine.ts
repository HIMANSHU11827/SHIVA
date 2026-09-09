export interface PopToolEntry {
  name: string;
  active: boolean;
  description?: string;
}

function asCleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asDescription(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isActiveFlag(record: Record<string, unknown>): boolean {
  return (
    record["active"] === true ||
    record["enabled"] === true ||
    record["selected"] === true ||
    record["on"] === true
  );
}

function pushTool(into: PopToolEntry[], item: unknown): void {
  if (typeof item === "string") {
    const name = asCleanName(item);
    if (name !== null) into.push({ name, active: false });
    return;
  }
  if (typeof item === "object" && item !== null) {
    const record = item as Record<string, unknown>;
    const name =
      asCleanName(record["name"]) ??
      asCleanName(record["id"]) ??
      asCleanName(record["tool"]);
    if (name === null) return;
    into.push({
      name,
      active: isActiveFlag(record),
      description:
        asDescription(record["description"]) ??
        asDescription(record["detail"]) ??
        asDescription(record["label"]),
    });
  }
}

export function normalizeTools(input: unknown): PopToolEntry[] {
  if (!Array.isArray(input)) return [];
  const entries: PopToolEntry[] = [];
  for (const item of input) pushTool(entries, item);
  return entries;
}

/** Look through common widget-data keys for a tools list. */
export function extractTools(
  widgetData?: Record<string, unknown>,
): PopToolEntry[] {
  if (!widgetData) return [];
  for (const key of ["tools", "toolList", "availableTools", "actions"]) {
    const entries = normalizeTools(widgetData[key]);
    if (entries.length > 0) return entries;
  }
  return [];
}

export function countActiveTools(tools: PopToolEntry[]): number {
  return tools.filter((tool) => tool.active).length;
}
