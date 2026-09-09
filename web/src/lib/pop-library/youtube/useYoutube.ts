import { useMemo } from "react";
import { getYoutubeVideo } from "./youtube-engine";

export function useYoutube(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  title: string,
) {
  return useMemo(() => getYoutubeVideo(widgetData, previewUrl, title), [widgetData, previewUrl, title]);
}
