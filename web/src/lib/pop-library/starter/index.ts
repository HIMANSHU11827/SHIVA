import type { PopDefinition } from "../types";

export const starter: PopDefinition = {
  kind: "starter",
  shape: "rectangle",
  label: "New Task",
  icon: "Sparkles",
  number: "27",
  defaultSize: "md",
  pinnable: true,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "starter",
  theme: {
    bg: "rgba(2,11,21,0.92)",
    border: "rgba(18,233,244,0.45)",
    glow: "rgba(18,233,244,0.18)",
    accent: "#12e9f4",
    text: "#e3fbff",
    muted: "#8fb4c3",
  },
  controls: [
    { id: "copy", label: "Copy", kind: "button", action: "copy" },
    { id: "dismiss", label: "Dismiss", kind: "button", tone: "danger", action: "dismiss" },
  ],
};

export { StarterPop } from "./StarterPop";
export { useStarter } from "./useStarter";
