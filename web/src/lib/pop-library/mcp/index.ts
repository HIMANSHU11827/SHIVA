import type { PopDefinition } from "../types";

export const mcp: PopDefinition = {
  kind: "mcp",
  shape: "list",
  label: "MCP Servers",
  icon: "Link",
  number: "6",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "mcp",
  theme: {
    bg: "rgba(6,24,20,0.94)",
    border: "rgba(52,211,153,0.45)",
    glow: "rgba(52,211,153,0.15)",
    accent: "#34d399",
    text: "#e6fff4",
    muted: "#6ee7b7",
  },
  controls: [],
};

export { McpPop } from "./McpPop";
export { useMcp } from "./useMcp";
export * from "./mcp-engine";
