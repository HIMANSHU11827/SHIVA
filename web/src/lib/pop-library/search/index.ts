import type { PopDefinition } from "../types";

export const search: PopDefinition = {
  kind: "search",
  shape: "rectangle",
  label: "Search",
  icon: "Globe",
  number: "24",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "search",
  theme: {
    bg: "rgba(12,14,32,0.94)",
    border: "rgba(129,140,248,0.5)",
    glow: "rgba(129,140,248,0.18)",
    accent: "#818cf8",
    text: "#eef0ff",
    muted: "#a5b4fc",
  },
  controls: [
    { id: "input", label: "Search...", kind: "input", action: "search", placeholder: "Search..." },
    { id: "go", label: "Search", kind: "button", tone: "primary", action: "search" },
  ],
};

export { SearchPop } from "./SearchPop";
export { useSearch } from "./useSearch";
export { getSearchResults, getSearchQuery, buildSearchAction } from "./search-engine";
export type { SearchResult } from "./search-engine";
