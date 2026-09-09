import type { PopDefinition } from "../types";

export const calculator: PopDefinition = {
  kind: "calculator",
  shape: "square",
  label: "Calculator",
  icon: "Calculator",
  number: "17",
  defaultSize: "sm",
  pinnable: true,
  popout: false,
  defaultLifetime: "permanent",
  autoPin: true,
  gatherKey: "calculator",
  theme: {
    bg: "rgba(2,11,21,0.92)",
    border: "rgba(18,233,244,0.45)",
    glow: "rgba(18,233,244,0.18)",
    accent: "#12e9f4",
    text: "#e3fbff",
    muted: "#8fb4c3",
  },
  controls: [
    {id: "display", label: "0", kind: "display"},
    {id: "keypad", label: "Keypad", kind: "input", action: "keypad"}
  ],
};
