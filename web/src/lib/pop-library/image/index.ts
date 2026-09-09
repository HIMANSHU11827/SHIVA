import type { PopDefinition } from "../types";

export const image: PopDefinition = {
  kind: "image",
  shape: "widescreen",
  label: "Image Search",
  icon: "Image",
  number: "10",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "image",
  theme: {
    bg: "rgba(6,22,30,0.94)",
    border: "rgba(34,211,238,0.45)",
    glow: "rgba(34,211,238,0.15)",
    accent: "#22d3ee",
    text: "#e8fbff",
    muted: "#67e8f9",
  },
  controls: [],
};

export { ImagePop } from "./ImagePop";
export { useImageViewer } from "./useImageViewer";
export { getImageUrls } from "./image-engine";
