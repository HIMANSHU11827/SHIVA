// Pure card-resolution logic for the generated pop. No React, no DOM.

export interface GeneratedCard {
  imageUrl: string;
  title: string;
  body: string;
}

function pick(data: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return "";
}

/** Resolve the generated image, title, and prompt body from widget data. */
export function getGeneratedCard(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  title: string,
  body: string,
): GeneratedCard {
  const data = widgetData ?? {};
  return {
    imageUrl: pick(data, ["imageUrl", "image", "src", "url"]) || (typeof previewUrl === "string" ? previewUrl : ""),
    title: pick(data, ["title", "prompt"]) || title || "Generated image",
    body: pick(data, ["body", "description", "prompt"]) || body || "",
  };
}
