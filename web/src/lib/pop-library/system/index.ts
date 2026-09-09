import type { PopDefinition } from "../types";

export const system: PopDefinition = {
  kind: "system",
  shape: "gauges",
  label: "System",
  icon: "Cpu",
  number: "25",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "system",
  theme: {
    bg: "rgba(10,16,26,0.94)",
    border: "rgba(148,163,184,0.45)",
    glow: "rgba(148,163,184,0.15)",
    accent: "#94a3b8",
    text: "#e8eef5",
    muted: "#64748b",
  },
  controls: [],
};

export { SystemPop } from "./SystemPop";
export { useSystemStats } from "./useSystemStats";
