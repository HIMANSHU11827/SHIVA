import { useMemo } from "react";
import {
  collectScreenSources,
  resolveScreenCaption,
  resolveScreenSrc,
} from "./screen-engine";
import type { PopProps } from "../types";

export function useScreenMirror(pop: PopProps["pop"]) {
  const src = useMemo(
    () =>
      resolveScreenSrc(pop.previewUrl, pop.widgetData, pop.previewUrl2),
    [pop.previewUrl, pop.previewUrl2, pop.widgetData],
  );
  const sources = useMemo(
    () =>
      collectScreenSources(pop.previewUrl, pop.widgetData, pop.previewUrl2),
    [pop.previewUrl, pop.previewUrl2, pop.widgetData],
  );
  const caption = useMemo(
    () => resolveScreenCaption(pop.title, pop.widgetData),
    [pop.title, pop.widgetData],
  );

  return { src, sources, caption, hasImage: src !== null };
}
