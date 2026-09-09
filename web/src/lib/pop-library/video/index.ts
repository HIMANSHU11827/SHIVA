import type { PopDefinition } from "../types";

export const video: PopDefinition = {
  kind: "video",
  shape: "widescreen",
  label: "Video",
  icon: "Video",
  number: "13",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "video",
  theme: {
    bg: "rgba(8,8,12,0.96)",
    border: "rgba(255,255,255,0.18)",
    glow: "rgba(255,255,255,0.06)",
    accent: "#f8fafc",
    text: "#f8fafc",
    muted: "#94a3b8",
  },
  controls: [
    {id: "play", label: "Play", kind: "toggle", tone: "primary", action: "play"}
  ],
};

export { VideoPop } from "./VideoPop";
export { useVideoPlayer } from "./useVideoPlayer";
