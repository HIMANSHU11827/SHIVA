import type { PopDefinition } from "../types";

export const tools: PopDefinition = {
  kind: "tools",
  shape: "grid",
  label: "Tools",
  icon: "Wrench",
  number: "2",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "tools",
  theme: {
    bg: "rgba(14,18,28,0.94)",
    border: "rgba(100,116,139,0.5)",
    glow: "rgba(100,116,139,0.16)",
    accent: "#94a3b8",
    text: "#e8edf3",
    muted: "#cbd5e1",
  },
  controls: [],
};

export { ToolsPop } from "./ToolsPop";
export { useTools } from "./useTools";
export * from "./tools-engine";
