// Shared types for the pop library

export type PopControlKind = "button" | "input" | "display" | "toggle" | "slider";

export interface PopControl {
  id: string;
  label: string;
  kind: PopControlKind;
  icon?: string;
  tone?: "primary" | "default" | "danger" | "success";
  action?: string;
  placeholder?: string;
}

export interface PopTheme {
  bg: string;
  border: string;
  glow: string;
  accent: string;
  text: string;
  muted: string;
}

export interface PopDefinition {
  kind: string;
  label: string;
  icon: string;
  number: string;
  defaultSize: "sm" | "md" | "lg" | "max";
  // Shape follows function: monitor|grid|tall|list|circle|square|widescreen|pill|rectangle|landscape|folder|blob|gauges|hex
  shape?: string;
  theme: PopTheme;
  controls: PopControl[];
  pinnable: boolean;
  popout: boolean;
  defaultLifetime: "temp" | "timer" | "permanent";
  defaultTtlMs?: number;
  autoPin: boolean;
  gatherKey: string;
}

export interface PopProps {
  pop: {
    id: string;
    kind: string;
    title: string;
    body: string;
    bodyRows?: string[];
    meta?: Array<{ label: string; value: string }>;
    progress?: number;
    previewUrl?: string;
    previewUrl2?: string;
    lifetime: string;
    ttlMs?: number;
    createdAt: number;
    priority: number;
    size?: "sm" | "md" | "lg" | "max";
    widgetData?: Record<string, unknown>;
    playing?: boolean;
    running?: boolean;
    trackIndex?: number;
  };
  onAction: (id: string, action: string) => void;
  onPopOut?: (id: string) => void;
  onPin?: (id: string) => void;
}

// Re-export from hud-pops for convenience
export type { HudPopAction } from "../hud-pops";
