import type { PopDefinition } from "../types";

export const time: PopDefinition = {
  kind: "time",
  shape: "circle",
  label: "Time",
  icon: "Clock",
  number: "20",
  defaultSize: "sm",
  pinnable: false,
  popout: false,
  defaultLifetime: "timer",
  defaultTtlMs: 8000,
  autoPin: false,
  gatherKey: "time",
  theme: {
    bg: "rgba(24,18,6,0.94)",
    border: "rgba(251,191,36,0.45)",
    glow: "rgba(251,191,36,0.16)",
    accent: "#fbbf24",
    text: "#fff8e6",
    muted: "#fcd34d",
  },
  controls: [],
};

export { TimePop } from "./TimePop";
export { useClock } from "./useClock";
