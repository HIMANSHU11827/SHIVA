import type { PopDefinition } from "../types";

export const chrome: PopDefinition = {
  kind: "chrome",
  shape: "rectangle",
  label: "Chrome",
  icon: "Globe",
  number: "16",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "chrome",
  theme: {
    bg: "rgba(8,18,34,0.94)",
    border: "rgba(66,133,244,0.5)",
    glow: "rgba(66,133,244,0.18)",
    accent: "#4285f4",
    text: "#e8f0fe",
    muted: "#93b4f8",
  },
  controls: [
    { id: "input", label: "Search or URL...", kind: "input", action: "navigate", placeholder: "Search or URL..." },
    { id: "go", label: "Go", kind: "button", tone: "primary", action: "navigate" },
  ],
};

export { ChromePop } from "./ChromePop";
export { useBrowser } from "./useBrowser";
export { normalizeUrl, initialBrowserUrl, buildNavigateAction } from "./browser-engine";
