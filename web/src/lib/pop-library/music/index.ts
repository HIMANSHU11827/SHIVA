import type { PopDefinition } from "../types";

export const music: PopDefinition = {
  kind: "music",
  shape: "circle",
  label: "Music Player",
  icon: "Music",
  number: "14",
  defaultSize: "md",
  pinnable: true,
  popout: true,
  defaultLifetime: "permanent",
  autoPin: true,
  gatherKey: "music",
  theme: {
    bg: "rgba(20,8,32,0.94)",
    border: "rgba(168,85,247,0.5)",
    glow: "rgba(168,85,247,0.2)",
    accent: "#c084fc",
    text: "#f5e8ff",
    muted: "#a78bfa",
  },
  controls: [
    {id: "prev", label: "Prev", kind: "button", action: "prev"},
    {id: "play", label: "Play", kind: "toggle", tone: "primary", action: "play"},
    {id: "next", label: "Next", kind: "button", action: "next"}
  ],
};

export { MusicPop } from "./MusicPop";
export { useMusicPlayer } from "./useMusicPlayer";
