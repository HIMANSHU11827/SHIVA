export interface GatewayStatus {
  online: boolean;
  label: string;
  modelCount: number;
  models: string[];
}

function toCleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    if (typeof item === "string") {
      const cleaned = item.trim();
      if (cleaned.length > 0) out.push(cleaned);
      continue;
    }
    if (typeof item === "object" && item !== null) {
      const record = item as Record<string, unknown>;
      const name =
        toCleanString(record["name"]) ??
        toCleanString(record["id"]) ??
        toCleanString(record["model"]);
      if (name !== null) out.push(name);
    }
  }
  return out;
}

function toCount(input: unknown, fallback: number): number {
  if (typeof input === "number" && Number.isFinite(input) && input >= 0) {
    return Math.floor(input);
  }
  if (typeof input === "string" && input.trim().length > 0) {
    const parsed = Number(input.trim());
    if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
  }
  return fallback;
}

function toOnlineFlag(widgetData: Record<string, unknown>): boolean | null {
  for (const key of ["online", "connected", "reachable", "alive", "up"]) {
    const value = widgetData[key];
    if (typeof value === "boolean") return value;
  }
  return null;
}

function statusTextIsOnline(value: unknown): boolean | null {
  const text = toCleanString(value);
  if (text === null) return null;
  const lower = text.toLowerCase();
  if (["online", "connected", "up", "ready", "ok", "healthy"].includes(lower)) {
    return true;
  }
  if (
    ["offline", "disconnected", "down", "error", "unreachable"].includes(lower)
  ) {
    return false;
  }
  return null;
}

export function parseGatewayStatus(
  widgetData?: Record<string, unknown>,
): GatewayStatus {
  const data = widgetData ?? {};
  let models = toStringArray(data["models"]);
  if (models.length === 0) {
    for (const key of ["modelList", "modelNames", "availableModels"]) {
      models = toStringArray(data[key]);
      if (models.length > 0) break;
    }
  }
  const rawCount =
    data["modelCount"] ??
    data["modelsCount"] ??
    data["count"] ??
    data["totalModels"];
  const modelCount = toCount(rawCount, models.length);

  const flag = toOnlineFlag(data);
  const fromStatus =
    statusTextIsOnline(data["status"]) ??
    statusTextIsOnline(data["state"]) ??
    statusTextIsOnline(data["health"]);
  const online = flag ?? fromStatus ?? modelCount > 0;

  return {
    online,
    label: online ? "Online" : "Offline",
    modelCount,
    models,
  };
}

export function gatewayStatusTone(status: GatewayStatus): string {
  return status.online ? "online" : "offline";
}
