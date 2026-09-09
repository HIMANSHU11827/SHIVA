import type { PopDefinition } from "../types";

export const terminal: PopDefinition = {
  kind: "terminal",
  shape: "tall",
  label: "Terminal",
  icon: "Terminal",
  number: "3",
  defaultSize: "lg",
  pinnable: true,
  popout: true,
  defaultLifetime: "permanent",
  autoPin: true,
  gatherKey: "terminal",
  theme: {
    bg: "rgba(0,0,0,0.95)",
    border: "rgba(0,255,65,0.35)",
    glow: "rgba(0,255,65,0.1)",
    accent: "#00ff41",
    text: "#00ff41",
    muted: "#008f11",
  },
  controls: [
    {id: "input", label: "Type command...", kind: "input", action: "run", placeholder: "Type command..."},
    {id: "run", label: "Run", kind: "button", tone: "success", action: "run"},
    {id: "clear", label: "Clear", kind: "button", tone: "default", action: "clear"}
  ],
};

export { TerminalPop } from "./TerminalPop";
export { useTerminal } from "./useTerminal";
