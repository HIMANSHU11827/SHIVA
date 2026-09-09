import type { PopDefinition } from "../types";

export const youtube: PopDefinition = {
  kind: "youtube",
  shape: "widescreen",
  label: "YouTube",
  icon: "Video",
  number: "15",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "youtube",
  theme: {
    bg: "rgba(28,6,8,0.95)",
    border: "rgba(255,0,0,0.4)",
    glow: "rgba(255,0,0,0.14)",
    accent: "#ff3333",
    text: "#ffe8e8",
    muted: "#fca5a5",
  },
  controls: [
    { id: "open_yt", label: "Open YouTube", kind: "button", tone: "primary", action: "open_yt" },
  ],
};

export { YoutubePop } from "./YoutubePop";
export { useYoutube } from "./useYoutube";
export { getYoutubeVideo, buildYoutubeOpenAction } from "./youtube-engine";
export type { YoutubeVideo } from "./youtube-engine";
