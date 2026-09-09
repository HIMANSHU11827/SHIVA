import type { PopDefinition } from "../types";

export const audio: PopDefinition = {
  kind: "audio",
  shape: "pill",
  label: "Audio",
  icon: "Music",
  number: "12",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "audio",
  theme: {
    bg: "rgba(4,24,28,0.94)",
    border: "rgba(45,212,191,0.45)",
    glow: "rgba(45,212,191,0.16)",
    accent: "#2dd4bf",
    text: "#e6fffa",
    muted: "#5eead4",
  },
  controls: [
    {id: "play", label: "Play", kind: "toggle", tone: "primary", action: "play"}
  ],
};

export { AudioPop } from "./AudioPop";
export { useAudioPlayer } from "./useAudioPlayer";
