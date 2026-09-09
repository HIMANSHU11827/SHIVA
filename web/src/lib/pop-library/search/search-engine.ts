// Pure search logic for the search pop. No React, no DOM.

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toResult(item: unknown): SearchResult | null {
  if (typeof item === "string") {
    const title = item.trim();
    return title === "" ? null : { title, url: "", snippet: "" };
  }
  if (typeof item !== "object" || item === null) return null;
  const record = item as Record<string, unknown>;
  const title = asText(record["title"]) || asText(record["label"]);
  const url = asText(record["url"]) || asText(record["link"]);
  const snippet = asText(record["snippet"]) || asText(record["body"]);
  if (title === "" && url === "") return null;
  return { title: title || url, url, snippet };
}

/** Extract typed search results from widget data. */
export function getSearchResults(widgetData: Record<string, unknown> | undefined): SearchResult[] {
  const raw = widgetData?.["results"];
  if (!Array.isArray(raw)) return [];
  const out: SearchResult[] = [];
  for (const item of raw) {
    const result = toResult(item);
    if (result) out.push(result);
  }
  return out;
}

/** Resolve the initial query from widget data, falling back to body text. */
export function getSearchQuery(widgetData: Record<string, unknown> | undefined, body: string): string {
  const query = widgetData?.["query"];
  if (typeof query === "string" && query.trim() !== "") return query;
  return body || "";
}

/** Build the action string emitted when the user searches. */
export function buildSearchAction(query: string): string {
  return `search:${query.trim()}`;
}
