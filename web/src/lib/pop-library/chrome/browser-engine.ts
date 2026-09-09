// Pure URL logic for the chrome pop. No React, no DOM.

const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
const LOOKS_LIKE_DOMAIN = /^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/;

/** Normalize raw address-bar input to a navigable https URL or a search URL. */
export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (trimmed === "") return "";
  if (HAS_SCHEME.test(trimmed)) return trimmed;
  if (LOOKS_LIKE_DOMAIN.test(trimmed)) return `https://${trimmed}`;
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Resolve the first URL to show from widget data, preview URL, or body text. */
export function initialBrowserUrl(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  body: string,
): string {
  const fromData = asText(widgetData?.["url"]) || asText(widgetData?.["href"]);
  if (fromData !== "") return fromData;
  if (typeof previewUrl === "string" && previewUrl.trim() !== "") return previewUrl.trim();
  if (/https?:\/\//.test(body)) {
    const match = body.match(/https?:\/\/\S+/);
    if (match) return match[0];
  }
  return "https://www.google.com";
}

/** Build the action string emitted when the user navigates. */
export function buildNavigateAction(url: string): string {
  return `navigate:${url}`;
}
