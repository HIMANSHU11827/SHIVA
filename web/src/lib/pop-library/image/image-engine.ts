// Pure URL collection for the image pop. No React, no DOM.

function pushUnique(urls: string[], value: unknown): void {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  if (trimmed !== "" && !urls.includes(trimmed)) urls.push(trimmed);
}

function pushList(urls: string[], value: unknown): void {
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (typeof item === "string") pushUnique(urls, item);
    else if (typeof item === "object" && item !== null) {
      const record = item as Record<string, unknown>;
      pushUnique(urls, record["src"]);
      pushUnique(urls, record["url"]);
    }
  }
}

/** Collect every gallery image URL from preview URLs and widget data. */
export function getImageUrls(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  previewUrl2: string | undefined,
): string[] {
  const urls: string[] = [];
  pushUnique(urls, previewUrl);
  pushUnique(urls, previewUrl2);
  const data = widgetData ?? {};
  pushUnique(urls, data["image"]);
  pushUnique(urls, data["imageUrl"]);
  pushUnique(urls, data["src"]);
  pushList(urls, data["images"]);
  pushList(urls, data["urls"]);
  return urls;
}
