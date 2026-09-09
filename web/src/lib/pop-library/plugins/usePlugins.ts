import { useMemo } from "react";
import { normalizePlugins } from "./plugins-engine";
import type { PopProps } from "../types";

export function usePlugins(pop: PopProps["pop"]) {
  const plugins = useMemo(
    () => normalizePlugins(pop.widgetData?.["plugins"] ?? pop.widgetData?.["items"]),
    [pop.widgetData],
  );
  const count = plugins.length;
  const activeCount = plugins.filter((plugin) => plugin.active).length;

  return { plugins, count, activeCount };
}
