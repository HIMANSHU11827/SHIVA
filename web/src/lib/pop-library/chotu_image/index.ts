import type { PopDefinition } from "../types";

export const chotu_image: PopDefinition = {
  kind: "chotu_image",
  shape: "square",
  label: "Chotu Image",
  icon: "Image",
  number: "9",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "chotu_image",
  theme: {
    bg: "rgba(28,18,6,0.94)",
    border: "rgba(251,146,60,0.5)",
    glow: "rgba(251,146,60,0.16)",
    accent: "#fb923c",
    text: "#fff3e6",
    muted: "#fdba74",
  },
  controls: [],
};

export { ChotuImagePop } from "./ChotuImagePop";
export { useChotuImage } from "./useChotuImage";
export * from "./chotu-image-engine";
