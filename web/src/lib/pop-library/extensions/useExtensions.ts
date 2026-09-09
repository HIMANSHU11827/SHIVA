import { useMemo } from "react";
import { normalizeExtensions } from "./extensions-engine";
import type { PopProps } from "../types";

export function useExtensions(pop: PopProps["pop"]) {
  const extensions = useMemo(
    () =>
      normalizeExtensions(
        pop.widgetData?.["extensions"] ?? pop.widgetData?.["items"],
      ),
    [pop.widgetData],
  );
  const count = extensions.length;
  const enabledCount = extensions.filter(
    (extension) => extension.enabled,
  ).length;

  return { extensions, count, enabledCount };
}
