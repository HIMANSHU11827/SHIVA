import { useMemo } from "react";
import { countActiveTools, extractTools } from "./tools-engine";
import type { PopProps } from "../types";

export function useTools(pop: PopProps["pop"]) {
  const tools = useMemo(
    () => extractTools(pop.widgetData),
    [pop.widgetData],
  );
  const activeCount = useMemo(() => countActiveTools(tools), [tools]);

  return { tools, activeCount, total: tools.length };
}
