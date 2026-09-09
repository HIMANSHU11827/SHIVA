import { useMemo } from "react";
import {
  collectChotuImageSources,
  resolveChotuImageAlt,
  resolveChotuImageCaption,
  resolveChotuImageSrc,
} from "./chotu-image-engine";
import type { PopProps } from "../types";

export function useChotuImage(pop: PopProps["pop"]) {
  const src = useMemo(
    () =>
      resolveChotuImageSrc(pop.previewUrl, pop.widgetData, pop.previewUrl2),
    [pop.previewUrl, pop.previewUrl2, pop.widgetData],
  );
  const sources = useMemo(
    () =>
      collectChotuImageSources(
        pop.previewUrl,
        pop.widgetData,
        pop.previewUrl2,
      ),
    [pop.previewUrl, pop.previewUrl2, pop.widgetData],
  );
  const alt = useMemo(
    () => resolveChotuImageAlt(pop.title, pop.widgetData),
    [pop.title, pop.widgetData],
  );
  const caption = useMemo(
    () => resolveChotuImageCaption(pop.widgetData),
    [pop.widgetData],
  );

  return { src, sources, alt, caption, hasImage: src !== null };
}
