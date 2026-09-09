import type { PopDefinition } from "../types";

export const screen: PopDefinition = {
  kind: "screen",
  shape: "monitor",
  label: "Screen Shout",
  icon: "Camera",
  number: "1",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "screen",
  theme: {
    bg: "rgba(4,10,18,0.95)",
    border: "rgba(18,233,244,0.4)",
    glow: "rgba(18,233,244,0.14)",
    accent: "#12e9f4",
    text: "#e3fbff",
    muted: "#8fb4c3",
  },
  controls: [],
};

export { ScreenPop } from "./ScreenPop";
export { useScreenMirror } from "./useScreenMirror";
export * from "./screen-engine";
