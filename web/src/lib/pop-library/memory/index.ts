import type { PopDefinition } from "../types";

export const memory: PopDefinition = {
  kind: "memory",
  shape: "hex",
  label: "Memory",
  icon: "Bot",
  number: "22",
  defaultSize: "md",
  pinnable: true,
  popout: false,
  defaultLifetime: "permanent",
  autoPin: true,
  gatherKey: "memory",
  theme: {
    bg: "rgba(2,11,21,0.92)",
    border: "rgba(18,233,244,0.45)",
    glow: "rgba(18,233,244,0.18)",
    accent: "#12e9f4",
    text: "#e3fbff",
    muted: "#8fb4c3",
  },
  controls: [
    { id: "confirm", label: "Remember", kind: "button", tone: "success", action: "confirm" },
  ],
};

export { MemoryPop } from "./MemoryPop";
export { useMemory } from "./useMemory";
