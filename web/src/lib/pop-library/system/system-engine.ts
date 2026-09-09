export interface SystemStats {
  cpu: number;
  ram: number;
  /** 0 when the source reports no swap — row hidden. */
  swap: number;
}

export function clampPercent(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 100) return 100;
  return Math.round(value);
}

export function parseSystemStats(widgetData: Record<string, unknown> | undefined): SystemStats {
  const swap = clampPercent(
    widgetData?.["swap"] ?? widgetData?.["swapPercent"] ?? widgetData?.["swap_usage"],
  );
  const direct = {
    cpu: clampPercent(widgetData?.["cpu"]),
    ram: clampPercent(widgetData?.["ram"]),
    swap,
  };
  if (direct.cpu !== 0 || direct.ram !== 0) return direct;
  // Legacy/alternate keys from gather layers
  return {
    cpu: clampPercent(widgetData?.["cpuPercent"] ?? widgetData?.["cpu_usage"]),
    ram: clampPercent(
      widgetData?.["ramPercent"] ?? widgetData?.["memPercent"] ?? widgetData?.["memory"],
    ),
    swap,
  };
}

export function statusFor(value: number): string {
  if (value >= 90) return "critical";
  if (value >= 70) return "high";
  if (value >= 40) return "moderate";
  return "low";
}

export function sameStats(a: SystemStats, b: SystemStats): boolean {
  return a.cpu === b.cpu && a.ram === b.ram && a.swap === b.swap;
}

/** Stroke offset for a circular gauge arc of given circumference. */
export function arcOffset(value: number, circumference: number): number {
  const v = clampPercent(value) / 100;
  return circumference * (1 - v);
}
