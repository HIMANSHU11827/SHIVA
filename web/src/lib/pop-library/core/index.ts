import type { PopDefinition } from "../types";

export const core: PopDefinition = {
  kind: "core",
  shape: "circle",
  label: "Shiva Core",
  icon: "Cpu",
  number: "26",
  defaultSize: "lg",
  pinnable: true,
  popout: true,
  defaultLifetime: "permanent",
  autoPin: false,
  gatherKey: "core",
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

export { CorePop } from "./CorePop";
export { useCore } from "./useCore";
