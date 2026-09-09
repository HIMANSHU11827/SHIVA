import { useMemo } from "react";
import { normalizeMemory, type MemoryCard } from "./memory-engine";

export function useMemory(
  widgetData: Record<string, unknown> | undefined,
): MemoryCard {
  return useMemo(() => normalizeMemory(widgetData), [widgetData]);
}
