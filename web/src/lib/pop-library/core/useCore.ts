import type { ShivaCoreState } from "@/components/ShivaCore";

export function useCore(widgetData?: Record<string, unknown>) {
  const data = widgetData ?? {};
  const state =
    data.state === "offline" || data.state === "ready" || data.state === "online"
      ? (data.state as ShivaCoreState)
      : "online";
  const processing = data.processing === true;
  const activeSessions =
    typeof data.activeSessions === "number" && Number.isFinite(data.activeSessions)
      ? data.activeSessions
      : 0;
  const cpuLoad =
    typeof data.cpuLoad === "number" && Number.isFinite(data.cpuLoad) ? data.cpuLoad : null;
  const caption =
    typeof data.caption === "string" && data.caption.trim()
      ? data.caption
      : "AUTONOMOUS INTELLIGENCE CORE";
  return { state, processing, activeSessions, cpuLoad, caption };
}
