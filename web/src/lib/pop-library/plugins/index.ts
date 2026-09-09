import type { PopDefinition } from "../types";

export const plugins: PopDefinition = {
  kind: "plugins",
  shape: "grid",
  label: "Plugins",
  icon: "Puzzle",
  number: "5",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "plugins",
  theme: {
    bg: "rgba(18,12,32,0.94)",
    border: "rgba(139,92,246,0.5)",
    glow: "rgba(139,92,246,0.18)",
    accent: "#8b5cf6",
    text: "#f0eaff",
    muted: "#a78bfa",
  },
  controls: [],
};

export { PluginsPop } from "./PluginsPop";
export { usePlugins } from "./usePlugins";
export * from "./plugins-engine";
