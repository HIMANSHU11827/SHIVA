import type { PopDefinition } from "../types";

export const extensions: PopDefinition = {
  kind: "extensions",
  shape: "list",
  label: "Extensions",
  icon: "Blocks",
  number: "7",
  defaultSize: "sm",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "extensions",
  theme: {
    bg: "rgba(30,14,6,0.94)",
    border: "rgba(249,115,22,0.5)",
    glow: "rgba(249,115,22,0.16)",
    accent: "#f97316",
    text: "#ffefe3",
    muted: "#fdba74",
  },
  controls: [],
};

export { ExtensionsPop } from "./ExtensionsPop";
export { useExtensions } from "./useExtensions";
export * from "./extensions-engine";
