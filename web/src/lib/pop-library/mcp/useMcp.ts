import { useMemo } from "react";
import { normalizeMcpServers } from "./mcp-engine";
import type { PopProps } from "../types";

export function useMcp(pop: PopProps["pop"]) {
  const servers = useMemo(
    () =>
      normalizeMcpServers(
        pop.widgetData?.["servers"] ?? pop.widgetData?.["items"],
      ),
    [pop.widgetData],
  );
  const count = servers.length;
  const onlineCount = servers.filter((server) => server.online).length;

  return { servers, count, onlineCount };
}
