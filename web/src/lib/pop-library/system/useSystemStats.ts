import { useEffect, useRef, useState } from "react";
import { parseSystemStats, sameStats, statusFor, type SystemStats } from "./system-engine";

interface UseSystemStatsResult {
  cpu: number;
  ram: number;
  swap: number;
  cpuStatus: string;
  ramStatus: string;
  live: boolean;
}

interface BrowserMemory {
  usedJSHeapSize?: number;
  jsHeapSizeLimit?: number;
}

function readBrowserRamPercent(): number | null {
  try {
    const perf = performance as unknown as { memory?: BrowserMemory };
    const mem = perf.memory;
    if (
      mem &&
      typeof mem.usedJSHeapSize === "number" &&
      typeof mem.jsHeapSizeLimit === "number" &&
      mem.jsHeapSizeLimit > 0
    ) {
      return Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100);
    }
  } catch {
    // performance.memory unavailable — fall through to gather data
  }
  return null;
}

function currentStats(widgetData: Record<string, unknown> | undefined): SystemStats {
  const parsed = parseSystemStats(widgetData);
  if (parsed.ram === 0) {
    const browserRam = readBrowserRamPercent();
    if (browserRam !== null) return { ...parsed, ram: browserRam };
  }
  return parsed;
}

export function useSystemStats(
  widgetData: Record<string, unknown> | undefined,
): UseSystemStatsResult {
  const [stats, setStats] = useState<SystemStats>(() => currentStats(widgetData));
  const latestRef = useRef(widgetData);
  latestRef.current = widgetData;

  useEffect(() => {
    setStats((prev) => {
      const next = currentStats(latestRef.current);
      return sameStats(prev, next) ? prev : next;
    });
    const timer = setInterval(() => {
      setStats((prev) => {
        const next = currentStats(latestRef.current);
        return sameStats(prev, next) ? prev : next;
      });
    }, 2000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return {
    cpu: stats.cpu,
    ram: stats.ram,
    swap: stats.swap,
    cpuStatus: statusFor(stats.cpu),
    ramStatus: statusFor(stats.ram),
    live: true,
  };
}
