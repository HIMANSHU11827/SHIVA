import type { PopDefinition } from "../types";

export const file: PopDefinition = {
  kind: "file",
  shape: "folder",
  label: "Files",
  icon: "FileText",
  number: "21",
  defaultSize: "md",
  pinnable: false,
  popout: true,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "file",
  theme: {
    bg: "rgba(26,20,8,0.94)",
    border: "rgba(245,158,11,0.45)",
    glow: "rgba(245,158,11,0.15)",
    accent: "#f59e0b",
    text: "#fff7e6",
    muted: "#fcd34d",
  },
  controls: [],
};

export { FilePop } from "./FilePop";
export { useFileManager } from "./useFileManager";
export * from "./file-engine";
