import type { PopDefinition } from "../types";

export const generated: PopDefinition = {
  kind: "generated",
  shape: "square",
  label: "Generated Image",
  icon: "Sparkles",
  number: "11",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "generated",
  theme: {
    bg: "rgba(30,8,28,0.94)",
    border: "rgba(232,121,249,0.5)",
    glow: "rgba(232,121,249,0.18)",
    accent: "#e879f9",
    text: "#fdf0ff",
    muted: "#f0abfc",
  },
  controls: [],
};

export { GeneratedPop } from "./GeneratedPop";
export { useGeneratedImage } from "./useGeneratedImage";
export { getGeneratedCard } from "./generated-engine";
export type { GeneratedCard } from "./generated-engine";
