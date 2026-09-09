import type { PopDefinition } from "../types";

export const mic: PopDefinition = {
  kind: "mic",
  shape: "circle",
  label: "Mic Player",
  icon: "Mic",
  number: "8",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "mic",
  theme: {
    bg: "rgba(30,6,10,0.94)",
    border: "rgba(255,107,107,0.5)",
    glow: "rgba(255,107,107,0.18)",
    accent: "#ff6b6b",
    text: "#ffe8e8",
    muted: "#fca5a5",
  },
  controls: [
    {id: "record", label: "Record", kind: "toggle", tone: "danger", action: "record"},
    {id: "play", label: "Play", kind: "button", tone: "primary", action: "play"}
  ],
};

export { MicPop } from "./MicPop";
export { useMicRecorder } from "./useMicRecorder";
