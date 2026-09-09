/**
 * HUD pop model — the real-time live-preview windows that float around the
 * Shiva HUD (never over the conversation) showing what Shiva is doing.
 *
 * Every pop is TEMPORARY by default. It becomes PERMANENT only when pinned
 * (by the user, via /pin or a pin button, or by Shiva auto-pinning something
 * worth remembering). Each pop also has a TIMER variant that shows a visible
 * lifetime and dismisses on its own.
 *
 * This module is deliberately UI-agnostic: it only models the data.
 */

export type PopTone =
  | "info"
  | "success"
  | "error"
  | "activity"
  | "mem"
  | "terminal"
  | "browser"
  | "media"
  | "screen";

export type PopKind =
  | "terminal"
  | "browser"
  | "websearch"
  | "screen"
  | "gui"
  | "cloud"
  | "media"
  | "app"
  | "tool"
  | "file"
  | "memory"
  | "subagent"
  | "mcp"
  | "plugin"
  | "skill"
  | "gateway"
  | "search"
  | "document"
  | "system"
  | "error";

export type PopLifetime = "temp" | "timer" | "permanent";

/** A button on an interactive pop. The HUD owns real behavior for built-in
 *  actions (start/pause, confirm, copy, add-reminder) while any other `id`
 *  emits a callback the host (ShivaHudPage) wires up. */
export interface HudPopAction {
  id: string;
  label: string;
  icon?: string;
  /** One of the HUD's built-in behaviors, or a custom id handled by the host. */
  action:
    | "start"
    | "pause"
    | "reset"
    | "confirm"
    | "dismiss"
    | "copy"
    | "play"
    | "pause-media"
    | "next"
    | "prev"
    | "add-reminder"
    | string;
  tone?: "primary" | "default" | "danger" | "success";
  /** For confirm-style actions: what the button becomes after use. */
  confirmedLabel?: string;
}

export interface HudPop {
  id: string;
  kind: PopKind;
  tone: PopTone;
  /** Short title e.g. "Terminal", "Web search", "Music player". */
  title: string;
  /** The real live content (command output, search text, player info, …). */
  body: string;
  bodyRows?: string[];
  /** Optional label/value pairs for the metadata strip. */
  meta?: Array<{ label: string; value: string }>;
  /** 0-100 live progress, when applicable. */
  progress?: number;
  /** Optional media/visual URL carried by the event. */
  previewUrl?: string;
  lifetime: PopLifetime;
  /** For timer pops: ms to live from createdAt. */
  ttlMs?: number;
  createdAt: number;
  /** Higher wins — prevents a status pop covering a critical error. */
  priority: number;
  /** Whether Shiva explicitly asked to surface this. */
  requested?: boolean;
  /** Optional extra detail for the "View details" expander. */
  detail?: string;
  /** Interactive buttons on the pop; each carries real, host-wired behavior. */
  actions?: HudPopAction[];
  /** For timer pops: whether it's currently running (for start/pause). */
  running?: boolean;
  /** For media pops: whether playback is currently playing. */
  playing?: boolean;
  /** For media pops: current track index / label. */
  trackIndex?: number;
}

/** Built-in action ids the HUD recognizes and implements directly. */
export const BUILTIN_POP_ACTIONS = new Set([
  "start",
  "pause",
  "reset",
  "confirm",
  "dismiss",
  "copy",
  "play",
  "pause-media",
  "next",
  "prev",
  "add-reminder",
]);

/** Priority ladder: critical errors roll over confirmations/task results/etc. */
export const POP_PRIORITY: Record<PopTone, number> = {
  error: 100,
  mem: 80,
  success: 70,
  screen: 60,
  browser: 60,
  media: 60,
  terminal: 55,
  activity: 50,
  info: 40,
};

let popCounter = 0;
/** Monotonic id — avoids the Date.now() collision used for messages. */
export function createPopId(): string {
  return `pop-${++popCounter}`;
}

export function toneForKind(kind: PopKind): PopTone {
  switch (kind) {
    case "terminal":
      return "terminal";
    case "browser":
    case "websearch":
    case "search":
      return "browser";
    case "media":
      return "media";
    case "screen":
    case "gui":
    case "cloud":
    case "app":
      return "screen";
    case "memory":
      return "mem";
    case "error":
      return "error";
    default:
      return "activity";
  }
}

/** Map a normalized gateway activity into a pop kind. */
export function kindFromLabel(
  label: string,
  eventType = "",
): PopKind {
  const value = `${label} ${eventType}`.toLowerCase();
  if (/error/.test(value)) return "error";
  if (/(terminal|shell|command|exec|bash|sh |powershell|zsh|fish|cmd)/.test(value)) return "terminal";
  if (/(browser|web|search)/.test(value)) return "websearch";
  if (/(video|audio|media|music|player|song|track|spotify|youtube)/.test(value)) return "media";
  if (/(screen|display|monitor|gui|cloud|computer)/.test(value)) return "screen";
  if (/(memory|remember|recall)/.test(value)) return "memory";
  if (/(subagent|agent)/.test(value)) return "subagent";
  if (/(mcp)/.test(value)) return "mcp";
  if (/(plugin)/.test(value)) return "plugin";
  if (/(skill)/.test(value)) return "skill";
  if (/(document|pdf|sheet|slide)/.test(value)) return "document";
  if (/(file|edit|write|read)/.test(value)) return "file";
  if (/(app|window)/.test(value)) return "app";
  if (/(gateway|connection)/.test(value)) return "gateway";
  return "tool";
}

/**
 * Detect whether a user message should trigger a **permanent memory pop**
 * (a greeting / identity / explicit "remember this") versus a plain turn.
 */
export function shouldAutoPin(text: string): boolean {
  const value = text.trim().toLowerCase();
  if (!value) return false;
  if (/(my name is|i am called|i'm called|i am |i'm |called myself)/.test(value)) return true;
  if (/^(hi|hii+|hello|helloo+|hey|yo|good (morning|evening|afternoon))\b/.test(value)) return true;
  if (/(remember this|please remember|note that i|important:)/.test(value)) return true;
  return false;
}

/** Detect a time/date question → show a temporary timer pop with the time. */
export function isTimeQuestion(text: string): boolean {
  const value = text.trim().toLowerCase();
  return !!/what('s| is)? the (time|date|day)|tell (me|us) (the )?(time|date|day)|current (time|date|day|time and date)\b/.test(value) || /(what time|today'?s date|today is|what'?s today)/.test(value);
}

/** Short format for a time pop body. */
export function formatNowWithSeconds(): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

/** CSS-safe z-index tier for a pop, derived from a base ladder. */
export function popZIndex(priority: number): number {
  return 20 + Math.min(priority, 40);
}
