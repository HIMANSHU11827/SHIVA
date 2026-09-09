export interface PopMcpServer {
  name: string;
  online: boolean;
}

function toOnline(record: Record<string, unknown>): boolean {
  const online = record["online"];
  if (typeof online === "boolean") return online;
  const status = record["status"];
  if (typeof status === "string") {
    const value = status.trim().toLowerCase();
    if (value === "online" || value === "connected") return true;
    if (value === "offline" || value === "disconnected") return false;
  }
  return true;
}

function readServer(item: unknown): PopMcpServer | null {
  if (typeof item === "string") {
    const name = item.trim();
    return name.length > 0 ? { name, online: true } : null;
  }
  if (typeof item === "object" && item !== null) {
    const record = item as Record<string, unknown>;
    const name = record["name"];
    if (typeof name !== "string") return null;
    const trimmed = name.trim();
    if (trimmed.length === 0) return null;
    return { name: trimmed, online: toOnline(record) };
  }
  return null;
}

export function normalizeMcpServers(input: unknown): PopMcpServer[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const servers: PopMcpServer[] = [];
  for (const item of input) {
    const server = readServer(item);
    if (server === null || seen.has(server.name)) continue;
    seen.add(server.name);
    servers.push(server);
  }
  return servers;
}
