import type { PopDefinition } from "../types";

export const weather: PopDefinition = {
  kind: "weather",
  shape: "landscape",
  label: "Weather",
  icon: "CloudSun",
  number: "18",
  defaultSize: "md",
  pinnable: true,
  popout: false,
  defaultLifetime: "temp",
  defaultTtlMs: 30000,
  autoPin: false,
  gatherKey: "weather",
  theme: {
    bg: "rgba(8,20,38,0.94)",
    border: "rgba(56,189,248,0.5)",
    glow: "rgba(56,189,248,0.18)",
    accent: "#38bdf8",
    text: "#e8f6ff",
    muted: "#7dd3fc",
  },
  controls: [
    { id: "refresh", label: "Refresh", kind: "button", tone: "default", action: "refresh" },
  ],
};

export { WeatherPop } from "./WeatherPop";
export { useWeather } from "./useWeather";
