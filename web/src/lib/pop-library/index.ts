import type { PopDefinition } from "./types";

export * from "./types";
export * from "./utils";
export * from "./components";

// Import all pop definitions
import { screen } from "./screen";
import { tools } from "./tools";
import { terminal } from "./terminal";
import { skills } from "./skills";
import { plugins } from "./plugins";
import { mcp } from "./mcp";
import { extensions } from "./extensions";
import { mic } from "./mic";
import { chotu_image } from "./chotu_image";
import { image } from "./image";
import { generated } from "./generated";
import { audio } from "./audio";
import { video } from "./video";
import { music } from "./music";
import { youtube } from "./youtube";
import { chrome } from "./chrome";
import { calculator } from "./calculator";
import { weather } from "./weather";
import { todo } from "./todo";
import { time } from "./time";
import { file } from "./file";
import { memory } from "./memory";
import { gateway } from "./gateway";
import { search } from "./search";
import { system } from "./system";
import { core } from "./core";
import { starter } from "./starter";

export const POP_LIBRARY: Record<string, PopDefinition> = {
  screen,
  tools,
  terminal,
  skills,
  plugins,
  mcp,
  extensions,
  mic,
  chotu_image,
  image,
  generated,
  audio,
  video,
  music,
  youtube,
  chrome,
  calculator,
  weather,
  todo,
  time,
  file,
  memory,
  gateway,
  search,
  system,
  core,
  starter,
};

export const POP_LIBRARY_ORDER = [
  "screen", "tools", "terminal", "skills", "plugins", "mcp", "extensions", "mic",
  "chotu_image", "image", "generated", "audio", "video", "music", "youtube", "chrome",
  "calculator", "weather", "todo", "time", "file", "memory", "gateway", "search", "system",
  "core", "starter",
];

export function getPopDefinition(kind: string): PopDefinition {
  const k = kind.toLowerCase();
  if (POP_LIBRARY[k]) return POP_LIBRARY[k];
  // Fallback for dynamic/unknown kinds
  return {
    kind: k,
    label: k.charAt(0).toUpperCase() + k.slice(1),
    icon: "Zap",
    number: "",
    defaultSize: "md",
    pinnable: true,
    popout: true,
    defaultLifetime: "temp",
    autoPin: false,
    gatherKey: k,
    theme: {
      bg: "rgba(2,11,21,0.92)",
      border: "rgba(18,233,244,0.45)",
      glow: "rgba(18,233,244,0.18)",
      accent: "#12e9f4",
      text: "#e3fbff",
      muted: "#8fb4c3",
    },
    controls: [{ id: "copy", label: "Copy", kind: "button", action: "copy" }],
  };
}

export function exportPopConfig(pop: Record<string, unknown>): string {
  return JSON.stringify({
    kind: pop.kind,
    title: pop.title,
    body: pop.body,
    size: pop.size,
    lifetime: pop.lifetime,
    ttlMs: pop.ttlMs,
    widgetData: pop.widgetData,
    actions: pop.actions,
    version: 1,
  }, null, 2);
}

export function importPopConfig(json: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(json);
    if (typeof parsed !== "object" || parsed === null) return null;
    if (typeof parsed.kind !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}
