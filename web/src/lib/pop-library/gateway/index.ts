import type { PopDefinition } from "../types";

export const gateway: PopDefinition = {
  kind: "gateway",
  shape: "pill",
  label: "Gateway",
  icon: "Wrench",
  number: "23",
  defaultSize: "sm",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "gateway",
  theme: {
    bg: "rgba(6,26,18,0.94)",
    border: "rgba(16,185,129,0.45)",
    glow: "rgba(16,185,129,0.15)",
    accent: "#10b981",
    text: "#e6fff4",
    muted: "#6ee7b7",
  },
  controls: [],
};

export { GatewayPop } from "./GatewayPop";
export { useGateway } from "./useGateway";
export * from "./gateway-engine";
