// Pure video-resolution logic for the youtube pop. No React, no DOM.

export interface YoutubeVideo {
  title: string;
  views: string;
  thumbnail: string;
  watchUrl: string;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Resolve thumbnail, title, views, and watch URL from widget data. */
export function getYoutubeVideo(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  title: string,
): YoutubeVideo {
  const data = widgetData ?? {};
  const videoId = asText(data["videoId"]);
  const watchUrl =
    asText(data["watchUrl"]) || asText(data["url"]) || (videoId !== "" ? `https://www.youtube.com/watch?v=${videoId}` : asText(previewUrl));
  const thumbnail =
    asText(data["thumbnail"]) ||
    asText(previewUrl) ||
    (videoId !== "" ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");
  return {
    title: asText(data["title"]) || title || "YouTube video",
    views: asText(data["views"]),
    thumbnail,
    watchUrl,
  };
}

/** Build the action string emitted when the user opens the video. */
export function buildYoutubeOpenAction(watchUrl: string): string {
  return watchUrl !== "" ? `open_yt:${watchUrl}` : "open_yt";
}
